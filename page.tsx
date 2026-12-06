"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
export default function Home(){
 const [menu,setMenu]=useState(false);
 return <main dir="rtl">
  <header className="topbar"><Link href="/" className="brand"><Image src="/images/school-logo.webp" alt="شعار المدرسة" width={62} height={62}/><span><b>MADRASATI</b><small>منصة مدرستي</small></span></Link>
   <nav><a href="#home">الرئيسية</a><a href="#services">الخدمات</a><a href="#about">عن المدرسة</a></nav>
   <div className="top-actions"><Link className="gold-btn" href="/signup">إنشاء حساب</Link><Link className="green-btn" href="/login">تسجيل الدخول</Link></div><button className="mobile-menu" onClick={()=>setMenu(!menu)} aria-label="فتح القائمة">☰</button></header>
  {menu&&<div className="mobile-links"><a href="#home" onClick={()=>setMenu(false)}>الرئيسية</a><a href="#services" onClick={()=>setMenu(false)}>الخدمات</a><a href="#about" onClick={()=>setMenu(false)}>عن المدرسة</a><Link href="/login">تسجيل الدخول</Link></div>}
  <section className="hero" id="home"><div className="hero-shade"></div><div className="hero-copy"><p className="eyebrow">مدرسة بهتيم الثانوية بنين</p><h1>مرحباً بكم في<br/><em>منصة مدرستي</em></h1><p>معاً نحو مستقبل تعليمي أفضل</p><Link className="gold-btn big" href="/login">ابدأ الآن ←</Link></div>
   <div className="hero-school"><h2>مدرسة بهتيم الثانوية بنين</h2><p>إدارة شرق شبرا الخيمة التعليمية</p></div><div className="hero-seal"><Image src="/images/education-banner.jpeg" alt="شعار الإدارة التعليمية" fill sizes="190px"/></div></section>
  <section className="quick" id="services"><Link href="/login"><span>▤</span><b>المواد الدراسية</b></Link><Link href="/login"><span>▣</span><b>الخدمات التعليمية</b></Link><Link href="/login"><span>♜</span><b>الأنشطة والفعاليات</b></Link><Link href="/login"><span>♧</span><b>مجتمع مدرستي</b></Link></section>
  <section className="about" id="about"><div><h2>مدرستي.. مجتمع تعليمي متكامل</h2><p>منصة رقمية تجمع الطلاب والمعلمين والإدارة، وتسهّل متابعة أخبار المدرسة والفعاليات والجداول والتواصل داخل الفصول.</p><Link className="green-btn" href="/login">الدخول إلى المنصة</Link></div><Image src="/images/school-logo.webp" alt="شعار مدرسة بهتيم الثانوية بنين" width={230} height={230}/></section>
  <footer>© {new Date().getFullYear()} منصة مدرستي – مدرسة بهتيم الثانوية بنين</footer>
 </main>
}
