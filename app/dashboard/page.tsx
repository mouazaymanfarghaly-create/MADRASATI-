
"use client";

import {
  useEffect,
  useMemo,
  useState,
  type FormEvent
} from "react";
import { useRouter } from "next/navigation";
import {
  onAuthStateChanged,
  signOut,
  type User
} from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import {
  collection,
  doc,
  getDoc,
  addDoc,
  query,
  where,
  onSnapshot,
  orderBy,
  serverTimestamp,
  updateDoc,
  type Query,
  type DocumentData
} from "firebase/firestore";

type Profile = {
  displayName: string;
  email?: string;
  phone?: string;
  gender?: string;
  role: "admin" | "teacher" | "student";
  approved?: boolean;
  system?: string;
  grade?: string;
  className?: string;
};

type Room = {
  id: string;
  title: string;
  system: string;
  grade: string;
  className: string;
  teacherIds?: string[];
};

type Item = {
  id: string;
  [key: string]: any;
};

const GRADES = [
  "الأول الثانوي",
  "الثاني الثانوي",
  "الثالث الثانوي"
];

const DAYS = [
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "السبت"
];

const PERIODS = [
  "الأولى",
  "الثانية",
  "الثالثة",
  "الرابعة",
  "الخامسة",
  "السادسة",
  "السابعة"
];

const CLOUD_NAME = "t3zpai2";
const UPLOAD_PRESET = "madrasati_upload";

function getTime(value: any): number {
  if (!value) return 0;

  if (typeof value.toMillis === "function") {
    return value.toMillis();
  }

  if (value.seconds) {
    return value.seconds * 1000;
  }

  return 0;
}

export default function Dashboard() {
  const router = useRouter();

  const [user, U] = useState<User | null>(null);
  const [profile, P] = useState<Profile | null>(null);
  const [loading, L] = useState(true);

  const [tab, T] = useState("posts");
  const [posts, Posts] = useState<Item[]>([]);
  const [rooms, Rooms] = useState<Room[]>([]);
  const [selected, Selected] = useState<Room | null>(null);
  const [messages, Messages] = useState<Item[]>([]);
  const [timetable, Timetable] = useState<Item[]>([]);
  const [evaluations, Evaluations] = useState<Item[]>([]);
  const [notice, Notice] = useState("");
  const [allUsers, AllUsers] = useState<Item[]>([]);
  const [postsLoading, PostsLoading] = useState(true);

  const [caption, C] = useState("");
  const [postFile, PF] = useState<File | null>(null);

  const [roomTitle, RT] = useState("");
  const [roomSystem, RS] = useState("نظامي");
  const [roomGrade, RG] = useState(GRADES[0]);
  const [roomNo, RN] = useState("1");

  const [subject, Subject] = useState("");
  const [day, Day] = useState(DAYS[0]);
  const [period, Period] = useState(PERIODS[0]);

  const [evaluationFile, EF] = useState<File | null>(null);
  const [msg, Msg] = useState("");
  const [teacherPick, TeacherPick] = useState<Record<string, string>>({});

  const admin = profile?.role === "admin";
  const teacher = profile?.role === "teacher";
  const student = profile?.role === "student";

  // تسجيل الدخول وتحميل بيانات الحساب
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        U(null);
        P(null);
        L(false);
        router.replace("/login");
        return;
      }

      U(u);

      try {
        const snap = await getDoc(doc(db, "users", u.uid));

        if (snap.exists()) {
          P(snap.data() as Profile);
        } else {
          P(null);
          Notice("ملف الحساب غير موجود في قاعدة البيانات. تواصل مع الإدارة.");
        }
      } catch (error) {
        console.error("Profile loading error:", error);
        Notice("تعذر تحميل بيانات الحساب.");
      } finally {
        L(false);
      }
    });

    return () => unsubscribe();
  }, [router]);

  // تحميل المنشورات للطلاب والمدرسين والإدارة
  useEffect(() => {
    if (!user || !profile) return;

    PostsLoading(true);

    const postsQuery = query(
      collection(db, "posts"),
      where("published", "==", true)
    );

    const unsubscribe = onSnapshot(
      postsQuery,
      (snapshot) => {
        const loadedPosts: Item[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data()
        }));

        loadedPosts.sort((a, b) => {
          return getTime(b.createdAt) - getTime(a.createdAt);
        });

        Posts(loadedPosts);
        PostsLoading(false);
      },
      (error) => {
        console.error("Posts loading error:", error);
        Posts([]);
        PostsLoading(false);
        Notice("تعذر تحميل المنشورات. تحقق من صلاحيات Firestore.");
      }
    );

    return () => unsubscribe();
  }, [user, profile]);

  // تحميل الفصول حسب صلاحية المستخدم
  useEffect(() => {
    if (!user || !profile) return;

    let q: Query<DocumentData>;

    if (admin) {
      q = query(collection(db, "rooms"));
    } else if (teacher) {
      q = query(
        collection(db, "rooms"),
        where("teacherIds", "array-contains", user.uid)
      );
    } else if (student && profile.approved) {
      q = query(
        collection(db, "rooms"),
        where("system", "==", profile.system),
        where("grade", "==", profile.grade),
        where("className", "==", profile.className)
      );
    } else {
      Rooms([]);
      return;
    }

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        Rooms(
          snapshot.docs.map((d) => ({
            id: d.id,
            ...d.data()
          } as Room))
        );
      },
      (error) => {
        console.error("Rooms loading error:", error);
        Notice("تعذر تحميل جروبات الفصول. راجع قواعد Firestore.");
      }
    );

    return () => unsubscribe();
  }, [user, profile, admin, teacher, student]);

  // تحميل المستخدمين للإدارة
  useEffect(() => {
    if (!admin) return;

    const unsubscribe = onSnapshot(
      collection(db, "users"),
      (snapshot) => {
        AllUsers(
          snapshot.docs.map((d) => ({
            id: d.id,
            ...d.data()
          }))
        );
      },
      (error) => {
        console.error("Users loading error:", error);
        Notice("تعذر تحميل قائمة المستخدمين.");
      }
    );

    return () => unsubscribe();
  }, [admin]);

  // بيانات الفصل المحدد
  useEffect(() => {
    if (!selected) {
      Messages([]);
      Timetable([]);
      Evaluations([]);
      return;
    }

    const messagesQuery = query(
      collection(db, "rooms", selected.id, "messages"),
      orderBy("createdAt", "asc")
    );

    const timetableQuery = query(
      collection(db, "rooms", selected.id, "timetable"),
      orderBy("createdAt", "asc")
    );

    const evaluationsQuery = query(
      collection(db, "rooms", selected.id, "evaluations"),
      orderBy("createdAt", "desc")
    );

    const unsubscribeMessages = onSnapshot(
      messagesQuery,
      (snapshot) => {
        Messages(
          snapshot.docs.map((d) => ({
            id: d.id,
            ...d.data()
          }))
        );
      },
      (error) => {
        console.error("Messages loading error:", error);
        Messages([]);
      }
    );

    const unsubscribeTimetable = onSnapshot(
      timetableQuery,
      (snapshot) => {
        Timetable(
          snapshot.docs.map((d) => ({
            id: d.id,
            ...d.data()
          }))
        );
      },
      (error) => {
        console.error("Timetable loading error:", error);
        Timetable([]);
      }
    );

    const unsubscribeEvaluations = onSnapshot(
      evaluationsQuery,
      (snapshot) => {
        Evaluations(
          snapshot.docs.map((d) => ({
            id: d.id,
            ...d.data()
          }))
        );
      },
      (error) => {
        console.error("Evaluations loading error:", error);
        Evaluations([]);
      }
    );

    return () => {
      unsubscribeMessages();
      unsubscribeTimetable();
      unsubscribeEvaluations();
    };
  }, [selected]);

  const teachers = useMemo(
    () => allUsers.filter((u) => u.role === "teacher"),
    [allUsers]
  );

  // رفع الصور إلى Cloudinary
  async function upload(file: File, path: string) {
    if (file.size > 10 * 1024 * 1024) {
      throw new Error("حجم الصورة يجب ألا يتجاوز 10 ميجابايت.");
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      throw new Error("يُسمح بصور JPG وPNG وWebP فقط.");
    }

    const formData = new FormData();

    formData.append("file", file);
    formData.append("upload_preset", UPLOAD_PRESET);
    formData.append("folder", path);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
      {
        method: "POST",
        body: formData
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error?.message || "فشل رفع الصورة إلى Cloudinary."
      );
    }

    return data.secure_url as string;
  }

  // إنشاء منشور
  async function createPost(e: FormEvent) {
    e.preventDefault();

    if (!admin || !caption.trim()) return;

    try {
      let imageUrl = "";

      if (postFile) {
        imageUrl = await upload(postFile, "school-posts");
      }

      await addDoc(collection(db, "posts"), {
        caption: caption.trim(),
        imageUrl,
        author: profile?.displayName || "إدارة المدرسة",
        published: true,
        createdAt: serverTimestamp()
      });

      C("");
      PF(null);
      Notice("تم نشر المنشور بنجاح.");
    } catch (error: any) {
      Notice(error?.message || "تعذر نشر المنشور.");
    }
  }

  // إنشاء فصل
  async function createRoom(e: FormEvent) {
    e.preventDefault();

    if (!admin) return;

    try {
      await addDoc(collection(db, "rooms"), {
        title: roomTitle.trim() || `${roomGrade} – فصل ${roomNo}`,
        system: roomSystem,
        grade: roomGrade,
        className: roomNo.trim(),
        teacherIds: [],
        createdAt: serverTimestamp()
      });

      RT("");
      Notice("تم إنشاء جروب الفصل.");
    } catch (error) {
      console.error("Create room error:", error);
      Notice("تعذر إنشاء الفصل. تحقق من صلاحيات الإدارة.");
    }
  }

  // إسناد مدرس إلى فصل
  async function assignTeacher(room: Room) {
    const uid = teacherPick[room.id];

    if (!uid) return;

    try {
      await updateDoc(doc(db, "rooms", room.id), {
        teacherIds: Array.from(
          new Set([...(room.teacherIds || []), uid])
        )
      });

      Notice("تم إسناد المدرس إلى الفصل.");
    } catch (error) {
      console.error("Assign teacher error:", error);
      Notice("تعذر إسناد المدرس.");
    }
  }

  // اعتماد طالب
  async function approveStudent(id: string) {
    try {
      await updateDoc(doc(db, "users", id), {
        approved: true
      });

      Notice("تم اعتماد الطالب.");
    } catch (error) {
      console.error("Approve student error:", error);
      Notice("تعذر اعتماد الطالب.");
    }
  }

  // تغيير صلاحية المستخدم
  async function changeRole(
    id: string,
    role: "teacher" | "student"
  ) {
    try {
      await updateDoc(doc(db, "users", id), {
        role,
        approved: role === "teacher"
      });

      Notice(
        role === "teacher"
          ? "تم تفعيل حساب المدرس."
          : "تم تغيير الصلاحية إلى طالب."
      );
    } catch (error) {
      console.error("Change role error:", error);
      Notice("تعذر تعديل الصلاحية.");
    }
  }

  // إضافة حصة للجدول
  async function addSchedule(e: FormEvent) {
    e.preventDefault();

    if (!admin || !selected || !subject.trim()) return;

    try {
      await addDoc(
        collection(db, "rooms", selected.id, "timetable"),
        {
          subject: subject.trim(),
          day,
          period,
          createdAt: serverTimestamp()
        }
      );

      Subject("");
      Notice("تمت إضافة الحصة إلى الجدول.");
    } catch (error) {
      console.error("Add schedule error:", error);
      Notice("تعذرت إضافة الحصة.");
    }
  }

  // رفع تقييم أسبوعي
  async function addEvaluation(e: FormEvent) {
    e.preventDefault();

    if (!teacher || !selected || !evaluationFile) return;

    try {
      const imageUrl = await upload(
        evaluationFile,
        `weekly-evaluations/${selected.id}`
      );

      await addDoc(
        collection(db, "rooms", selected.id, "evaluations"),
        {
          imageUrl,
          teacherId: user?.uid,
          teacher: profile?.displayName,
          createdAt: serverTimestamp()
        }
      );

      EF(null);
      Notice("تم رفع التقييم الأسبوعي.");
    } catch (error: any) {
      console.error("Add evaluation error:", error);
      Notice(error?.message || "تعذر رفع التقييم.");
    }
  }

  // إرسال رسالة
  async function sendMessage(e: FormEvent) {
    e.preventDefault();

    if (!selected || !user || !msg.trim()) return;

    try {
      await addDoc(
        collection(db, "rooms", selected.id, "messages"),
        {
          text: msg.trim(),
          senderId: user.uid,
          sender: profile?.displayName || user.email,
          createdAt: serverTimestamp()
        }
      );

      Msg("");
    } catch (error) {
      console.error("Send message error:", error);
      Notice("تعذر إرسال الرسالة. تأكد أنك عضو في هذا الفصل.");
    }
  }

  async function logout() {
    await signOut(auth);
    router.replace("/");
  }

  if (loading || !user || !profile) {
    return (
      <main className="auth" dir="rtl">
        <div className="auth-card">
          {loading
            ? "جارٍ تحميل حسابك..."
            : "لا يمكن فتح المنصة بهذا الحساب."}

          {!loading && (
            <button onClick={logout}>تسجيل الخروج</button>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="dash" dir="rtl">
      <header className="dashhead">
        <div className="dashbrand">
          <img src="/images/school-logo.webp" alt="شعار المدرسة" />

          <div>
            <h1>مدرستي</h1>
            <div>
              {profile.displayName} ·{" "}
              {admin ? "الإدارة" : teacher ? "مدرس" : "طالب"}
            </div>
          </div>
        </div>

        <button className="logout" onClick={logout}>
          تسجيل الخروج
        </button>
      </header>

      <div className="dashbody">
        <div className="panel welcome">
          <div>
            <h2>مرحباً بك في مجتمع مدرستي</h2>
            <p>
              مدرسة بهتيم الثانوية بنين – إدارة شرق شبرا الخيمة التعليمية
            </p>
          </div>

          {student && !profile.approved && (
            <p className="tag">
              حسابك قيد مراجعة الإدارة. يمكنك متابعة المنشورات،
              وسيتم فتح جروب الفصل بعد اعتماد بياناتك.
            </p>
          )}
        </div>

        {notice && (
          <div className="notice" role="status">
            {notice}
            <button onClick={() => Notice("")}>×</button>
          </div>
        )}

        <div className="tabs">
          <button
            className={tab === "posts" ? "active" : ""}
            onClick={() => {
              T("posts");
              Selected(null);
            }}
          >
            المنشورات والفعاليات
          </button>

          <button
            className={tab === "rooms" ? "active" : ""}
            onClick={() => {
              T("rooms");
              Selected(null);
            }}
          >
            جروبات الفصول والشات
          </button>

          {admin && (
            <button
              className={tab === "manage" ? "active" : ""}
              onClick={() => {
                T("manage");
                Selected(null);
              }}
            >
              لوحة الإدارة
            </button>
          )}
        </div>

        {tab === "posts" && (
          <>
            <h2 className="section-title">أخبار وفعاليات المدرسة</h2>

            {admin && (
              <section className="panel">
                <h3>إضافة منشور جديد</h3>

                <form onSubmit={createPost} className="stack">
                  <textarea
                    placeholder="اكتب تفاصيل الفعالية أو الإعلان..."
                    value={caption}
                    onChange={(e) => C(e.target.value)}
                    required
                  />

                  <label>صورة المنشور (اختياري)</label>

                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => PF(e.target.files?.[0] || null)}
                  />

                  <button>نشر المنشور</button>
                </form>
              </section>
            )}

            <div className="feed">
              {posts.map((p) => (
                <Post
                  key={p.id}
                  post={p}
                  user={user}
                  profile={profile}
                />
              ))}
            </div>

            {postsLoading && (
              <div className="empty">جارٍ تحميل المنشورات...</div>
            )}

            {!postsLoading && posts.length === 0 && (
              <div className="empty">
                لا توجد منشورات منشورة حتى الآن.
              </div>
            )}
          </>
        )}

        {tab === "manage" && admin && (
          <>
            <section className="panel">
              <h2>إنشاء جروب فصل</h2>

              <form onSubmit={createRoom} className="form-grid">
                <label>
                  اسم الجروب
                  <input
                    placeholder="مثال: أولى ثانوي فصل 1"
                    value={roomTitle}
                    onChange={(e) => RT(e.target.value)}
                  />
                </label>

                <label>
                  النظام
                  <select
                    value={roomSystem}
                    onChange={(e) => RS(e.target.value)}
                  >
                    <option>نظامي</option>
                    <option>خدمات</option>
                  </select>
                </label>

                <label>
                  الصف
                  <select
                    value={roomGrade}
                    onChange={(e) => RG(e.target.value)}
                  >
                    {GRADES.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>

                <label>
                  رقم الفصل
                  <input
                    value={roomNo}
                    onChange={(e) => RN(e.target.value)}
                    required
                  />
                </label>

                <button>إنشاء الفصل</button>
              </form>
            </section>

            <section className="panel">
              <h2>إدارة الفصول وإسناد المدرسين</h2>

              {rooms.length === 0 && (
                <p>لم يتم إنشاء فصول بعد.</p>
              )}

              <div className="roomlist">
                {rooms.map((r) => (
                  <div className="room" key={r.id}>
                    <b>{r.title}</b>
                    <p>
                      {r.system} · {r.grade} · فصل {r.className}
                    </p>

                    <label>إسناد مدرس</label>

                    <select
                      value={teacherPick[r.id] || ""}
                      onChange={(e) =>
                        TeacherPick((v) => ({
                          ...v,
                          [r.id]: e.target.value
                        }))
                      }
                    >
                      <option value="">اختر مدرساً</option>

                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.displayName} – {t.email}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={() => assignTeacher(r)}
                      disabled={!teacherPick[r.id]}
                    >
                      إسناد المدرس
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel">
              <h2>طلبات اعتماد الطلاب</h2>

              <div className="roomlist">
                {allUsers
                  .filter((u) => u.role === "student" && !u.approved)
                  .map((u) => (
                    <div className="room" key={u.id}>
                      <b>{u.displayName}</b>
                      <p>
                        {u.system} · {u.grade} · فصل {u.className}
                      </p>
                      <p>{u.email} · {u.phone}</p>

                      <button onClick={() => approveStudent(u.id)}>
                        اعتماد الطالب
                      </button>
                    </div>
                  ))}
              </div>

              {allUsers.filter(
                (u) => u.role === "student" && !u.approved
              ).length === 0 && (
                <p>لا توجد طلبات معلقة حالياً.</p>
              )}
            </section>

            <section className="panel">
              <h2>إدارة صلاحيات المستخدمين</h2>

              <p className="muted">
                يمكن تحويل حساب مسجل إلى مدرس، أو إعادة صلاحية المدرس إلى طالب.
              </p>

              <div className="roomlist">
                {allUsers
                  .filter((u) => u.id !== user.uid)
                  .map((u) => (
                    <div className="room" key={u.id}>
                      <b>{u.displayName}</b>
                      <p>{u.email}</p>

                      <span className="tag">
                        {u.role === "admin"
                          ? "مدير"
                          : u.role === "teacher"
                            ? "مدرس"
                            : "طالب"}
                      </span>

                      {u.role !== "admin" && (
                        <button
                          onClick={() =>
                            changeRole(
                              u.id,
                              u.role === "teacher" ? "student" : "teacher"
                            )
                          }
                        >
                          {u.role === "teacher"
                            ? "إرجاعه لطالب"
                            : "تفعيل كمدرس"}
                        </button>
                      )}
                    </div>
                  ))}
              </div>
            </section>
          </>
        )}

        {tab === "rooms" && !selected && (
          <>
            <h2 className="section-title">جروبات الفصول الدراسية</h2>

            {student && !profile.approved && (
              <p className="empty">
                سيظهر جروب فصلك بعد اعتماد بياناتك من الإدارة.
              </p>
            )}

            <div className="roomlist">
              {rooms.map((r) => (
                <button
                  className="room room-button"
                  key={r.id}
                  onClick={() => Selected(r)}
                >
                  <b>{r.title}</b>
                  <p>
                    {r.system} · {r.grade} · فصل {r.className}
                  </p>
                  <span className="tag">دخول الفصل ←</span>
                </button>
              ))}
            </div>

            {rooms.length === 0 && profile.approved !== false && (
              <p className="empty">
                لا توجد فصول متاحة لحسابك حالياً.
              </p>
            )}
          </>
        )}

        {tab === "rooms" && selected && (
          <>
            <button
              className="back-button"
              onClick={() => Selected(null)}
            >
              ← العودة إلى الفصول
            </button>

            <section className="panel">
              <h2>{selected.title}</h2>
              <p>
                {selected.system} · {selected.grade} · فصل {selected.className}
              </p>

              <h3>جدول الحصص</h3>

              {admin && (
                <form onSubmit={addSchedule} className="form-grid">
                  <label>
                    المادة
                    <input
                      placeholder="اسم المادة"
                      value={subject}
                      onChange={(e) => Subject(e.target.value)}
                      required
                    />
                  </label>

                  <label>
                    اليوم
                    <select
                      value={day}
                      onChange={(e) => Day(e.target.value)}
                    >
                      {DAYS.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    الحصة
                    <select
                      value={period}
                      onChange={(e) => Period(e.target.value)}
                    >
                      {PERIODS.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>

                  <button>إضافة حصة</button>
                </form>
              )}

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>اليوم</th>
                      <th>الحصة</th>
                      <th>المادة</th>
                    </tr>
                  </thead>

                  <tbody>
                    {timetable.map((t) => (
                      <tr key={t.id}>
                        <td>{t.day}</td>
                        <td>{t.period}</td>
                        <td>{t.subject}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {timetable.length === 0 && (
                <p className="muted">
                  لم تتم إضافة جدول لهذا الفصل بعد.
                </p>
              )}
            </section>

            <section className="panel">
              <h3>التقييمات الأسبوعية</h3>

              {teacher && (
                <form onSubmit={addEvaluation} className="stack">
                  <label>رفع صورة التقييم</label>

                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    required
                    onChange={(e) =>
                      EF(e.target.files?.[0] || null)
                    }
                  />

                  <button>رفع التقييم</button>
                </form>
              )}

              <div className="evaluation-grid">
                {evaluations.map((v) => (
                  <article className="evaluation" key={v.id}>
                    <img src={v.imageUrl} alt="التقييم الأسبوعي" />
                    <div>
                      بواسطة: {v.teacher || "مدرس الفصل"}
                    </div>
                  </article>
                ))}
              </div>

              {evaluations.length === 0 && (
                <p className="muted">
                  لا توجد تقييمات مرفوعة بعد.
                </p>
              )}
            </section>

            <section className="panel">
              <h3>شات الفصل</h3>

              <p className="muted">
                المحادثة متاحة لطلاب الفصل والمدرسين المسندين إليه.
              </p>

              <div className="messages" aria-live="polite">
                {messages.map((m) => (
                  <div
                    className={`message ${
                      m.senderId === user.uid ? "mine" : ""
                    }`}
                    key={m.id}
                  >
                    <b>{m.sender || "عضو"}</b>
                    <div>{m.text}</div>
                  </div>
                ))}

                {messages.length === 0 && (
                  <p className="muted">
                    ابدأ المحادثة برسالة للفصل.
                  </p>
                )}
              </div>

              <form onSubmit={sendMessage} className="inline">
                <input
                  placeholder="اكتب رسالتك..."
                  value={msg}
                  onChange={(e) => Msg(e.target.value)}
                  maxLength={2000}
                />

                <button disabled={!msg.trim()}>
                  إرسال
                </button>
              </form>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

// مكون المنشور والتعليقات
function Post({
  post,
  user,
  profile
}: {
  post: Item;
  user: User;
  profile: Profile;
}) {
  const [comments, Comments] = useState<Item[]>([]);
  const [comment, Comment] = useState("");
  const [error, Error] = useState("");

  useEffect(() => {
    const commentsQuery = query(
      collection(db, "posts", post.id, "comments"),
      orderBy("createdAt", "asc")
    );

    const unsubscribe = onSnapshot(
      commentsQuery,
      (snapshot) => {
        Comments(
          snapshot.docs.map((d) => ({
            id: d.id,
            ...d.data()
          }))
        );
        Error("");
      },
      (err) => {
        console.error("Comments loading error:", err);
        Error("تعذر تحميل التعليقات.");
      }
    );

    return () => unsubscribe();
  }, [post.id]);

  async function addComment(e: FormEvent) {
    e.preventDefault();

    if (!comment.trim()) return;

    try {
      await addDoc(
        collection(db, "posts", post.id, "comments"),
        {
          text: comment.trim(),
          uid: user.uid,
          author: profile.displayName || user.email,
          createdAt: serverTimestamp()
        }
      );

      Comment("");
      Error("");
    } catch (err) {
      console.error("Add comment error:", err);
      Error("تعذر إضافة التعليق. تحقق من صلاحيات Firestore.");
    }
  }

  return (
    <article className="post">
      {post.imageUrl && (
        <img src={post.imageUrl} alt="صورة المنشور" />
      )}

      <div className="postbody">
        <span className="muted">
          {post.author || "إدارة المدرسة"}
        </span>

        <p className="post-caption">{post.caption}</p>

        <div className="comments">
          <b>التعليقات</b>

          {comments.map((c) => (
            <p key={c.id}>
              <strong>{c.author || "مستخدم"}:</strong> {c.text}
            </p>
          ))}

          {error && <small className="error">{error}</small>}

          <form onSubmit={addComment} className="inline">
            <input
              placeholder="اكتب تعليقاً..."
              value={comment}
              onChange={(e) => Comment(e.target.value)}
              maxLength={1000}
            />

            <button disabled={!comment.trim()}>
              تعليق
            </button>
          </form>
        </div>
      </div>
    </article>
  );
}
