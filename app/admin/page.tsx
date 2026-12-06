
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import {
  collection,
  doc,
  getDoc,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  deleteDoc
} from "firebase/firestore";

type Item = {
  id: string;
  [key: string]: any;
};

type Room = {
  id: string;
  title: string;
  system: string;
  grade: string;
  className: string;
  teacherIds?: string[];
};

const ADMIN_NAMES = [
  "الإداري الأول",
  "الإداري الثاني",
  "الإداري الثالث",
  "الإداري الرابع",
  "الإداري الخامس",
  "الإداري السادس",
  "الإداري السابع",
  "الإداري الثامن",
  "الإداري التاسع",
  "الإداري العاشر"
];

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

export default function AdminPage() {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminName, setAdminName] = useState("");
  const [tab, setTab] = useState("overview");
  const [notice, setNotice] = useState("");

  const [posts, setPosts] = useState<Item[]>([]);
  const [users, setUsers] = useState<Item[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);

  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [messages, setMessages] = useState<Item[]>([]);
  const [timetable, setTimetable] = useState<Item[]>([]);
  const [evaluations, setEvaluations] = useState<Item[]>([]);

  const [caption, setCaption] = useState("");
  const [postFile, setPostFile] = useState<File | null>(null);

  const [roomTitle, setRoomTitle] = useState("");
  const [roomSystem, setRoomSystem] = useState("نظامي");
  const [roomGrade, setRoomGrade] = useState(GRADES[0]);
  const [roomNo, setRoomNo] = useState("1");

  const [teacherPick, setTeacherPick] = useState<Record<string, string>>({});

  const [subject, setSubject] = useState("");
  const [day, setDay] = useState(DAYS[0]);
  const [period, setPeriod] = useState(PERIODS[0]);

  const [message, setMessage] = useState("");

  // التحقق من الحساب الإداري
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);

      if (!currentUser) {
        setIsAdmin(false);
        setLoading(false);
        router.replace("/login");
        return;
      }

      try {
        const profile = await getDoc(doc(db, "users", currentUser.uid));

        if (!profile.exists() || profile.data().role !== "admin") {
          setIsAdmin(false);
          setNotice("هذا الحساب ليس لديه صلاحية دخول الإدارة.");
          setLoading(false);
          return;
        }

        setIsAdmin(true);
      } catch {
        setNotice("تعذر التحقق من صلاحية الحساب.");
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [router]);

  // تحميل المنشورات
  useEffect(() => {
    if (!isAdmin) return;

    return onSnapshot(
      query(collection(db, "posts"), orderBy("createdAt", "desc")),
      (snapshot) => {
        setPosts(snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data()
        })));
      },
      () => setNotice("تعذر تحميل المنشورات.")
    );
  }, [isAdmin]);

  // تحميل المستخدمين
  useEffect(() => {
    if (!isAdmin) return;

    return onSnapshot(
      collection(db, "users"),
      (snapshot) => {
        setUsers(snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data()
        })));
      },
      () => setNotice("تعذر تحميل المستخدمين.")
    );
  }, [isAdmin]);

  // تحميل الفصول
  useEffect(() => {
    if (!isAdmin) return;

    return onSnapshot(
      collection(db, "rooms"),
      (snapshot) => {
        setRooms(snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data()
        } as Room)));
      },
      () => setNotice("تعذر تحميل الفصول.")
    );
  }, [isAdmin]);

  // تحميل بيانات الفصل المختار
  useEffect(() => {
    if (!selectedRoom || !isAdmin) {
      setMessages([]);
      setTimetable([]);
      setEvaluations([]);
      return;
    }

    const roomId = selectedRoom.id;

    const stopMessages = onSnapshot(
      query(
        collection(db, "rooms", roomId, "messages"),
        orderBy("createdAt", "asc")
      ),
      (snapshot) => {
        setMessages(snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data()
        })));
      },
      () => setMessages([])
    );

    const stopTimetable = onSnapshot(
      query(
        collection(db, "rooms", roomId, "timetable"),
        orderBy("createdAt", "asc")
      ),
      (snapshot) => {
        setTimetable(snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data()
        })));
      },
      () => setTimetable([])
    );

    const stopEvaluations = onSnapshot(
      query(
        collection(db, "rooms", roomId, "evaluations"),
        orderBy("createdAt", "desc")
      ),
      (snapshot) => {
        setEvaluations(snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data()
        })));
      },
      () => setEvaluations([])
    );

    return () => {
      stopMessages();
      stopTimetable();
      stopEvaluations();
    };
  }, [selectedRoom, isAdmin]);

  async function uploadImage(file: File, folder: string) {
    if (file.size > 10 * 1024 * 1024) {
      throw new Error("حجم الصورة يجب ألا يتجاوز 10 ميجابايت.");
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      throw new Error("الصور المسموحة JPG وPNG وWebP فقط.");
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", UPLOAD_PRESET);
    formData.append("folder", folder);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
      {
        method: "POST",
        body: formData
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error?.message || "فشل رفع الصورة.");
    }

    return result.secure_url as string;
  }

  function adminData() {
    return {
      adminName,
      adminUid: user?.uid || "",
      updatedAt: serverTimestamp()
    };
  }

  // نشر إعلان أو خبر
  async function createPost(e: FormEvent) {
    e.preventDefault();

    if (!isAdmin || !adminName || !caption.trim()) return;

    try {
      let imageUrl = "";

      if (postFile) {
        imageUrl = await uploadImage(postFile, "school-posts");
      }

      await addDoc(collection(db, "posts"), {
        caption: caption.trim(),
        imageUrl,
        author: adminName,
        published: true,
        createdAt: serverTimestamp(),
        adminUid: user?.uid,
        adminName
      });

      setCaption("");
      setPostFile(null);
      setNotice("تم نشر المنشور بنجاح.");
    } catch (error: any) {
      setNotice(error.message || "تعذر نشر المنشور.");
    }
  }

  // حذف منشور
  async function removePost(id: string) {
    if (!confirm("هل تريد حذف هذا المنشور؟")) return;

    try {
      await deleteDoc(doc(db, "posts", id));
      setNotice("تم حذف المنشور.");
    } catch {
      setNotice("تعذر حذف المنشور.");
    }
  }

  // إنشاء فصل
  async function createRoom(e: FormEvent) {
    e.preventDefault();

    if (!adminName || !roomNo.trim()) return;

    try {
      await addDoc(collection(db, "rooms"), {
        title: roomTitle.trim() || `${roomGrade} – فصل ${roomNo}`,
        system: roomSystem,
        grade: roomGrade,
        className: roomNo.trim(),
        teacherIds: [],
        createdAt: serverTimestamp(),
        createdBy: adminName,
        ...adminData()
      });

      setRoomTitle("");
      setNotice("تم إنشاء الفصل بنجاح.");
    } catch {
      setNotice("تعذر إنشاء الفصل.");
    }
  }

  // إسناد مدرس إلى فصل
  async function assignTeacher(room: Room) {
    const teacherId = teacherPick[room.id];
    if (!teacherId) return;

    try {
      await updateDoc(doc(db, "rooms", room.id), {
        teacherIds: Array.from(
          new Set([...(room.teacherIds || []), teacherId])
        ),
        ...adminData()
      });

      setNotice("تم إسناد المدرس إلى الفصل.");
    } catch {
      setNotice("تعذر إسناد المدرس.");
    }
  }

  // اعتماد طالب
  async function approveStudent(id: string) {
    try {
      await updateDoc(doc(db, "users", id), {
        approved: true,
        approvedBy: adminName,
        ...adminData()
      });

      setNotice("تم اعتماد الطالب.");
    } catch {
      setNotice("تعذر اعتماد الطالب.");
    }
  }

  // تغيير صلاحية المستخدم
  async function changeRole(id: string, role: "teacher" | "student") {
    try {
      await updateDoc(doc(db, "users", id), {
        role,
        approved: role === "teacher",
        ...adminData()
      });

      setNotice("تم تعديل صلاحية المستخدم.");
    } catch {
      setNotice("تعذر تعديل الصلاحية.");
    }
  }

  // إضافة حصة
  async function addSchedule(e: FormEvent) {
    e.preventDefault();

    if (!selectedRoom || !subject.trim()) return;

    try {
      await addDoc(
        collection(db, "rooms", selectedRoom.id, "timetable"),
        {
          subject: subject.trim(),
          day,
          period,
          createdAt: serverTimestamp(),
          ...adminData()
        }
      );

      setSubject("");
      setNotice("تمت إضافة الحصة.");
    } catch {
      setNotice("تعذرت إضافة الحصة.");
    }
  }

  // حذف حصة
  async function removeSchedule(id: string) {
    if (!selectedRoom || !confirm("هل تريد حذف هذه الحصة؟")) return;

    try {
      await deleteDoc(
        doc(db, "rooms", selectedRoom.id, "timetable", id)
      );
      setNotice("تم حذف الحصة.");
    } catch {
      setNotice("تعذر حذف الحصة.");
    }
  }

  // إرسال رسالة في شات الفصل
  async function sendMessage(e: FormEvent) {
    e.preventDefault();

    if (!selectedRoom || !message.trim()) return;

    try {
      await addDoc(
        collection(db, "rooms", selectedRoom.id, "messages"),
        {
          text: message.trim(),
          senderId: user?.uid,
          sender: adminName,
          createdAt: serverTimestamp(),
          adminName
        }
      );

      setMessage("");
    } catch {
      setNotice("تعذر إرسال الرسالة.");
    }
  }

  async function logout() {
    await signOut(auth);
    router.replace("/");
  }

  if (loading) {
    return (
      <main className="auth" dir="rtl">
        <div className="auth-card">جارٍ التحقق من حساب الإدارة...</div>
      </main>
    );
  }

  if (!user || !isAdmin) {
    return (
      <main className="auth" dir="rtl">
        <div className="auth-card">
          <h2>دخول الإدارة غير متاح</h2>
          <p>{notice || "يجب تسجيل الدخول بحساب إداري."}</p>
          <button onClick={() => router.push("/login")}>
            تسجيل الدخول
          </button>
          <button onClick={() => router.push("/")}>
            الصفحة الرئيسية
          </button>
        </div>
      </main>
    );
  }

  if (!adminName) {
    return (
      <main className="auth" dir="rtl">
        <div className="auth-card">
          <img
            src="/images/school-logo.webp"
            alt="شعار المدرسة"
            style={{ width: 90, margin: "0 auto 15px", display: "block" }}
          />
          <h2>مرحباً بك في إدارة مدرستي</h2>
          <p>اختر اسمك للمتابعة إلى لوحة الإدارة.</p>

          <select
            value={adminName}
            onChange={(e) => setAdminName(e.target.value)}
          >
            <option value="">اختر اسم الإداري</option>
            {ADMIN_NAMES.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>

          <button
            disabled={!adminName}
            onClick={() => setTab("overview")}
          >
            دخول لوحة الإدارة
          </button>

          <button className="logout" onClick={logout}>
            تسجيل الخروج
          </button>
        </div>
      </main>
    );
  }

  const students = users.filter((u) => u.role === "student");
  const pendingStudents = students.filter((u) => !u.approved);
  const teachers = users.filter((u) => u.role === "teacher");

  return (
    <main className="dash" dir="rtl">
      <header className="dashhead">
        <div className="dashbrand">
          <img src="/images/school-logo.webp" alt="شعار المدرسة" />
          <div>
            <h1>إدارة مدرستي</h1>
            <div>{adminName} · لوحة تحكم الإدارة</div>
          </div>
        </div>

        <button className="logout" onClick={logout}>
          تسجيل الخروج
        </button>
      </header>

      <div className="dashbody">
        <section className="panel welcome">
          <h2>مرحباً {adminName}</h2>
          <p>مدرسة بهتيم الثانوية بنين – إدارة شرق شبرا الخيمة التعليمية</p>
        </section>

        {notice && (
          <div className="notice" role="status">
            {notice}
            <button onClick={() => setNotice("")}>×</button>
          </div>
        )}

        <nav className="tabs">
          {[
            ["overview", "الرئيسية"],
            ["posts", "المنشورات"],
            ["students", "الطلاب"],
            ["users", "الصلاحيات"],
            ["rooms", "الفصول والمدرسون"],
            ["schedule", "الجداول"],
            ["evaluations", "التقييمات"],
            ["chat", "شات الفصول"]
          ].map(([key, label]) => (
            <button
              key={key}
              className={tab === key ? "active" : ""}
              onClick={() => {
                setTab(key);
                if (key !== "schedule" && key !== "chat" && key !== "evaluations") {
                  setSelectedRoom(null);
                }
              }}
            >
              {label}
            </button>
          ))}
        </nav>

        {tab === "overview" && (
          <>
            <h2 className="section-title">ملخص إدارة المدرسة</h2>
            <div className="roomlist">
              <div className="panel">
                <h3>إجمالي الطلاب</h3>
                <h2>{students.length}</h2>
              </div>
              <div className="panel">
                <h3>طلبات الاعتماد</h3>
                <h2>{pendingStudents.length}</h2>
              </div>
              <div className="panel">
                <h3>المدرسون</h3>
                <h2>{teachers.length}</h2>
              </div>
              <div className="panel">
                <h3>الفصول</h3>
                <h2>{rooms.length}</h2>
              </div>
              <div className="panel">
                <h3>المنشورات</h3>
                <h2>{posts.length}</h2>
              </div>
            </div>
          </>
        )}

        {tab === "posts" && (
          <>
            <section className="panel">
              <h2>نشر خبر أو إعلان جديد</h2>
              <form onSubmit={createPost} className="stack">
                <textarea
                  placeholder="اكتب تفاصيل الخبر أو الفعالية..."
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  required
                />

                <label>صورة المنشور (اختياري)</label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setPostFile(e.target.files?.[0] || null)}
                />

                <button disabled={!caption.trim()}>نشر المنشور</button>
              </form>
            </section>

            <h2 className="section-title">المنشورات المنشورة</h2>
            <div className="feed">
              {posts.map((post) => (
                <article className="post" key={post.id}>
                  {post.imageUrl && (
                    <img src={post.imageUrl} alt="صورة المنشور" />
                  )}
                  <div className="postbody">
                    <b>{post.author || "إدارة المدرسة"}</b>
                    <p className="post-caption">{post.caption}</p>
                    <button
                      className="logout"
                      onClick={() => removePost(post.id)}
                    >
                      حذف المنشور
                    </button>
                  </div>
                </article>
              ))}
              {posts.length === 0 && <p className="empty">لا توجد منشورات.</p>}
            </div>
          </>
        )}

        {tab === "students" && (
          <>
            <section className="panel">
              <h2>طلبات اعتماد الطلاب</h2>
              {pendingStudents.map((student) => (
                <div className="room" key={student.id}>
                  <b>{student.displayName || student.name || "طالب"}</b>
                  <p>{student.email} · {student.phone}</p>
                  <p>
                    {student.system} · {student.grade} · فصل {student.className}
                  </p>
                  <button onClick={() => approveStudent(student.id)}>
                    اعتماد الطالب
                  </button>
                </div>
              ))}
              {pendingStudents.length === 0 && (
                <p>لا توجد طلبات اعتماد معلقة.</p>
              )}
            </section>

            <section className="panel">
              <h2>الطلاب المعتمدون</h2>
              {students.filter((s) => s.approved).map((student) => (
                <div className="room" key={student.id}>
                  <b>{student.displayName || student.name || "طالب"}</b>
                  <p>{student.email} · {student.phone}</p>
                  <p>
                    {student.system} · {student.grade} · فصل {student.className}
                  </p>
                  <span className="tag">حساب معتمد</span>
                </div>
              ))}
            </section>
          </>
        )}

        {tab === "users" && (
          <section className="panel">
            <h2>إدارة صلاحيات المستخدمين</h2>
            {users.filter((u) => u.id !== user.uid).map((person) => (
              <div className="room" key={person.id}>
                <b>{person.displayName || person.name || "مستخدم"}</b>
                <p>{person.email}</p>
                <span className="tag">
                  {person.role === "admin" ? "مدير" :
                    person.role === "teacher" ? "مدرس" : "طالب"}
                </span>

                {person.role !== "admin" && (
                  <button
                    onClick={() =>
                      changeRole(
                        person.id,
                        person.role === "teacher" ? "student" : "teacher"
                      )
                    }
                  >
                    {person.role === "teacher" ? "إرجاعه لطالب" : "تفعيل كمدرس"}
                  </button>
                )}
              </div>
            ))}
          </section>
        )}

        {tab === "rooms" && (
          <>
            <section className="panel">
              <h2>إنشاء جروب فصل جديد</h2>
              <form onSubmit={createRoom} className="form-grid">
                <label>
                  اسم الجروب
                  <input
                    value={roomTitle}
                    onChange={(e) => setRoomTitle(e.target.value)}
                    placeholder="مثال: أولى ثانوي فصل 1"
                  />
                </label>

                <label>
                  النظام
                  <select
                    value={roomSystem}
                    onChange={(e) => setRoomSystem(e.target.value)}
                  >
                    <option>نظامي</option>
                    <option>خدمات</option>
                  </select>
                </label>

                <label>
                  الصف
                  <select
                    value={roomGrade}
                    onChange={(e) => setRoomGrade(e.target.value)}
                  >
                    {GRADES.map((grade) => (
                      <option key={grade}>{grade}</option>
                    ))}
                  </select>
                </label>

                <label>
                  رقم الفصل
                  <input
                    value={roomNo}
                    onChange={(e) => setRoomNo(e.target.value)}
                    required
                  />
                </label>

                <button>إنشاء الفصل</button>
              </form>
            </section>

            <section className="panel">
              <h2>الفصول وإسناد المدرسين</h2>
              {rooms.map((room) => (
                <div className="room" key={room.id}>
                  <b>{room.title}</b>
                  <p>{room.system} · {room.grade} · فصل {room.className}</p>

                  <label>اختيار مدرس</label>
                  <select
                    value={teacherPick[room.id] || ""}
                    onChange={(e) =>
                      setTeacherPick((old) => ({
                        ...old,
                        [room.id]: e.target.value
                      }))
                    }
                  >
                    <option value="">اختر مدرساً</option>
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.displayName || teacher.name} – {teacher.email}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={() => assignTeacher(room)}
                    disabled={!teacherPick[room.id]}
                  >
                    إسناد المدرس
                  </button>
                </div>
              ))}
              {rooms.length === 0 && <p>لم يتم إنشاء فصول بعد.</p>}
            </section>
          </>
        )}

        {(tab === "schedule" || tab === "evaluations" || tab === "chat") && (
          <section className="panel">
            <h2>اختر الفصل</h2>
            <div className="roomlist">
              {rooms.map((room) => (
                <button
                  className="room room-button"
                  key={room.id}
                  onClick={() => setSelectedRoom(room)}
                >
                  <b>{room.title}</b>
                  <p>{room.system} · {room.grade} · فصل {room.className}</p>
                  {selectedRoom?.id === room.id && "✓ الفصل المحدد"}
                </button>
              ))}
            </div>
          </section>
        )}

        {selectedRoom && tab === "schedule" && (
          <section className="panel">
            <h2>جدول {selectedRoom.title}</h2>
            <form onSubmit={addSchedule} className="form-grid">
              <label>
                المادة
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                />
              </label>

              <label>
                اليوم
                <select value={day} onChange={(e) => setDay(e.target.value)}>
                  {DAYS.map((x) => <option key={x}>{x}</option>)}
                </select>
              </label>

              <label>
                الحصة
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                >
                  {PERIODS.map((x) => <option key={x}>{x}</option>)}
                </select>
              </label>

              <button>إضافة الحصة</button>
            </form>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>اليوم</th>
                    <th>الحصة</th>
                    <th>المادة</th>
                    <th>الإجراء</th>
                  </tr>
                </thead>
                <tbody>
                  {timetable.map((item) => (
                    <tr key={item.id}>
                      <td>{item.day}</td>
                      <td>{item.period}</td>
                      <td>{item.subject}</td>
                      <td>
                        <button onClick={() => removeSchedule(item.id)}>
                          حذف
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {selectedRoom && tab === "evaluations" && (
          <section className="panel">
            <h2>تقييمات {selectedRoom.title}</h2>
            <div className="evaluation-grid">
              {evaluations.map((item) => (
                <article className="evaluation" key={item.id}>
                  <img src={item.imageUrl} alt="التقييم الأسبوعي" />
                  <div>بواسطة: {item.teacher || "مدرس الفصل"}</div>
                </article>
              ))}
            </div>
            {evaluations.length === 0 && <p>لا توجد تقييمات لهذا الفصل.</p>}
          </section>
        )}

        {selectedRoom && tab === "chat" && (
          <section className="panel">
            <h2>شات {selectedRoom.title}</h2>
            <div className="messages" aria-live="polite">
              {messages.map((item) => (
                <div className="message" key={item.id}>
                  <b>{item.sender || "عضو"}</b>
                  <div>{item.text}</div>
                </div>
              ))}
              {messages.length === 0 && <p>لا توجد رسائل حتى الآن.</p>}
            </div>

            <form onSubmit={sendMessage} className="inline">
              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="اكتب رسالة..."
                maxLength={2000}
              />
              <button disabled={!message.trim()}>إرسال</button>
            </form>
          </section>
        )}
      </div>
    </main>
  );
}
