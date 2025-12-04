import React, { useState, useEffect, useRef } from "react";
import { Toaster } from "@/components/ui/toaster";
import { useToast } from "@/hooks/use-toast";
import { 
  Users, 
  UserPlus, 
  Search, 
  Dumbbell, 
  Calendar, 
  CheckCircle2, 
  AlertCircle, 
  LogOut,
  Menu,
  History,
  CreditCard,
  Upload
} from "lucide-react";
import logoUrl from "@assets/generated_images/popeye_gym_logo.png";

// Types
interface Member {
  id: string;
  name: string;
  phone: string;
  dob: string;
  code: number;
  branch: "kurdi" | "gamaliya";
  subscriptionType: number; // months
  startDate: string;
  daysRemaining: number;
  sessionsRemaining: number;
  price: number;
  discount: number;
  paid: number;
  image?: string;
  history: AttendanceRecord[];
  active: boolean;
}

interface AttendanceRecord {
  date: string;
  time: string;
  type: "session" | "manual_deduct";
}

// Mock Data Initial State
const INITIAL_MEMBERS: Member[] = [];

// Audio Context Helper
const playSound = (type: "success" | "error" | "warning") => {
  const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioContext) return;
  
  const ctx = new AudioContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  
  osc.connect(gain);
  gain.connect(ctx.destination);
  
  if (type === "success") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime); // High beep
    osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
  } else if (type === "error") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(150, ctx.currentTime); // Low buzz
    osc.frequency.linearRampToValueAtTime(100, ctx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } else {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(440, ctx.currentTime);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  }
};

function App() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"dashboard" | "new-member" | "members" | "search">("dashboard");
  const [members, setMembers] = useState<Member[]>(INITIAL_MEMBERS);
  const [attendanceCode, setAttendanceCode] = useState("");
  const [lastAttendedMember, setLastAttendedMember] = useState<Member | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    dob: "",
    code: "",
    branch: "gamaliya" as "gamaliya" | "kurdi",
    months: "1",
    discount: "0",
    paid: "",
    image: null as File | null
  });

  // Derived Form State
  const availableCodes = Array.from({ length: 1000 }, (_, i) => i + 1).filter(
    c => !members.some(m => m.code === c)
  );

  const calculatePrice = () => {
    const basePrice = formData.branch === "gamaliya" ? 350 : 400;
    const months = parseInt(formData.months);
    return basePrice * months;
  };

  const calculateDaysAndSessions = (months: number) => {
    return {
      days: months * 30,
      sessions: months * 26
    };
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.code || !formData.name || !formData.phone) {
      toast({ title: "خطأ", description: "يرجى ملء جميع الحقول المطلوبة", variant: "destructive" });
      return;
    }

    const months = parseInt(formData.months);
    const { days, sessions } = calculateDaysAndSessions(months);
    const price = calculatePrice();
    
    // Create Image URL if file exists
    const imageUrl = formData.image ? URL.createObjectURL(formData.image) : undefined;

    const newMember: Member = {
      id: Math.random().toString(36).substr(2, 9),
      name: formData.name,
      phone: formData.phone,
      dob: formData.dob,
      code: parseInt(formData.code),
      branch: formData.branch,
      subscriptionType: months,
      startDate: new Date().toISOString(),
      daysRemaining: days,
      sessionsRemaining: sessions,
      price: price,
      discount: parseInt(formData.discount) || 0,
      paid: parseInt(formData.paid) || price,
      active: true,
      history: [],
      image: imageUrl
    };

    setMembers([...members, newMember]);
    toast({ title: "تم بنجاح", description: "تم إضافة العضو الجديد بنجاح" });
    playSound("success");
    setFormData({
      name: "",
      phone: "",
      dob: "",
      code: "",
      branch: "gamaliya",
      months: "1",
      discount: "0",
      paid: "",
      image: null
    });
  };

  const handleAttendance = (e: React.FormEvent) => {
    e.preventDefault();
    const code = parseInt(attendanceCode);
    const memberIndex = members.findIndex(m => m.code === code);

    if (memberIndex === -1) {
      playSound("error");
      toast({ title: "خطأ", description: "كود غير صحيح أو غير مسجل", variant: "destructive" });
      setLastAttendedMember(null);
      return;
    }

    const member = members[memberIndex];
    const today = new Date().toDateString();
    const hasAttendedToday = member.history.some(h => new Date(h.date).toDateString() === today);

    if (hasAttendedToday) {
      playSound("warning");
      const confirmDeduct = window.confirm(`اللاعب ${member.name} سجل حضوره اليوم بالفعل. هل تريد خصم حصة إضافية؟`);
      if (!confirmDeduct) return;
    }

    if (member.daysRemaining <= 0 || member.sessionsRemaining <= 0) {
       playSound("error");
       toast({ title: "تنبيه", description: "انتهى اشتراك هذا اللاعب!", variant: "destructive" });
       setLastAttendedMember(member);
       return;
    }

    const updatedMembers = [...members];
    updatedMembers[memberIndex] = {
      ...member,
      sessionsRemaining: member.sessionsRemaining - 1,
      daysRemaining: member.daysRemaining - 1,
      history: [
        { date: new Date().toISOString(), time: new Date().toLocaleTimeString('ar-EG'), type: "session" },
        ...member.history
      ]
    };

    setMembers(updatedMembers);
    setLastAttendedMember(updatedMembers[memberIndex]);
    playSound("success");
    setAttendanceCode("");
    toast({ title: "تسجيل حضور", description: `تم تسجيل حضور ${member.name}` });
  };

  const filteredMembers = members.filter(m => 
    m.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    m.phone.includes(searchQuery) || 
    m.code.toString().includes(searchQuery)
  );

  return (
    <div className="min-h-screen bg-background text-foreground flex font-sans dir-rtl">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'w-64' : 'w-20'} bg-card border-l border-border transition-all duration-300 flex flex-col relative z-20 shadow-xl`}>
        <div className="p-4 flex items-center justify-center border-b border-border/50">
           {sidebarOpen ? (
             <div className="flex flex-col items-center">
               <img src={logoUrl} alt="Popeye Gym" className="w-24 h-24 object-contain mb-2 drop-shadow-[0_0_15px_rgba(139,0,0,0.5)]" />
               <h1 className="text-2xl font-display text-primary tracking-widest">POPEYE GYM</h1>
             </div>
           ) : (
             <img src={logoUrl} alt="Logo" className="w-12 h-12" />
           )}
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <button 
            onClick={() => setActiveTab("dashboard")}
            className={`w-full flex items-center p-3 rounded-lg transition-all ${activeTab === "dashboard" ? "bg-primary text-white shadow-[0_0_20px_rgba(139,0,0,0.4)]" : "hover:bg-secondary text-muted-foreground hover:text-foreground"}`}
          >
            <Dumbbell className="w-6 h-6 ml-3" />
            {sidebarOpen && <span className="font-bold">لوحة التحكم</span>}
          </button>

          <div className="pt-4 pb-2">
            {sidebarOpen && <p className="text-xs text-muted-foreground px-2 mb-2 font-bold uppercase tracking-wider">المشتركين</p>}
            <button 
              onClick={() => setActiveTab("new-member")}
              className={`w-full flex items-center p-3 rounded-lg transition-all ${activeTab === "new-member" ? "bg-secondary text-foreground border-r-4 border-primary" : "hover:bg-secondary text-muted-foreground hover:text-foreground"}`}
            >
              <UserPlus className="w-5 h-5 ml-3" />
              {sidebarOpen && <span>عضو جديد</span>}
            </button>
            <button 
              onClick={() => setActiveTab("members")}
              className={`w-full flex items-center p-3 rounded-lg transition-all ${activeTab === "members" ? "bg-secondary text-foreground border-r-4 border-primary" : "hover:bg-secondary text-muted-foreground hover:text-foreground"}`}
            >
              <Users className="w-5 h-5 ml-3" />
              {sidebarOpen && <span>جميع الأعضاء</span>}
            </button>
          </div>

          <button 
            onClick={() => setActiveTab("search")}
            className={`w-full flex items-center p-3 rounded-lg transition-all ${activeTab === "search" ? "bg-secondary text-foreground border-r-4 border-primary" : "hover:bg-secondary text-muted-foreground hover:text-foreground"}`}
          >
            <Search className="w-5 h-5 ml-3" />
            {sidebarOpen && <span>بحث شامل</span>}
          </button>
        </nav>

        <div className="p-4 border-t border-border">
          <button className="w-full flex items-center p-2 text-red-500 hover:bg-red-950/30 rounded-lg transition-colors">
            <LogOut className="w-5 h-5 ml-3" />
            {sidebarOpen && <span>تسجيل خروج</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto bg-[url('https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=2070&auto=format&fit=crop')] bg-cover bg-center relative">
        <div className="absolute inset-0 bg-background/90 backdrop-blur-sm"></div>
        
        <div className="relative z-10 p-8">
          
          {/* Header */}
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-3xl font-bold text-white flex items-center gap-3">
              {activeTab === 'dashboard' && "تسجيل الحضور اليومي"}
              {activeTab === 'new-member' && "إضافة عضو جديد"}
              {activeTab === 'members' && "قائمة المشتركين"}
              {activeTab === 'search' && "البحث عن مشترك"}
            </h2>
            <div className="flex items-center gap-4 text-sm text-muted-foreground bg-card/50 px-4 py-2 rounded-full border border-border">
              <span>{new Date().toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
              <Calendar className="w-4 h-4" />
            </div>
          </div>

          {/* Dashboard / Attendance View */}
          {activeTab === "dashboard" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Attendance Input */}
              <div className="bg-card border border-border p-8 rounded-2xl shadow-2xl relative overflow-hidden group">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary to-transparent"></div>
                <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                  <CheckCircle2 className="text-primary" />
                  تسجيل حضور
                </h3>
                <form onSubmit={handleAttendance} className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium mb-2 text-muted-foreground">كود اللاعب</label>
                    <input 
                      type="number" 
                      value={attendanceCode}
                      onChange={(e) => setAttendanceCode(e.target.value)}
                      className="w-full text-4xl font-display tracking-widest text-center bg-secondary border-2 border-border rounded-xl p-4 focus:border-primary focus:ring-4 focus:ring-primary/20 transition-all outline-none text-white placeholder:text-muted-foreground/20"
                      placeholder="000"
                      autoFocus
                    />
                  </div>
                  <button type="submit" className="w-full bg-primary hover:bg-primary/90 text-white text-lg font-bold py-4 rounded-xl transition-all shadow-[0_0_30px_rgba(139,0,0,0.3)] hover:shadow-[0_0_50px_rgba(139,0,0,0.5)] active:scale-[0.98]">
                    تأكيد الحضور
                  </button>
                </form>
              </div>

              {/* Member Details Display */}
              <div className="bg-card border border-border p-8 rounded-2xl shadow-2xl relative min-h-[400px]">
                {lastAttendedMember ? (
                  <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="flex items-start gap-6">
                      <div className="w-32 h-32 rounded-2xl bg-secondary border-2 border-primary/50 overflow-hidden shadow-lg flex items-center justify-center">
                         {lastAttendedMember.image ? (
                           <img src={lastAttendedMember.image} alt={lastAttendedMember.name} className="w-full h-full object-cover" />
                         ) : (
                           <Users className="w-12 h-12 text-muted-foreground" />
                         )}
                      </div>
                      <div className="flex-1">
                        <h3 className="text-3xl font-bold text-primary mb-2">{lastAttendedMember.name}</h3>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary border border-border text-sm">
                          <span className="text-muted-foreground">الكود:</span>
                          <span className="font-mono font-bold text-white text-lg">{lastAttendedMember.code}</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mt-6">
                      <div className="bg-secondary/50 p-4 rounded-xl border border-border">
                        <div className="text-sm text-muted-foreground mb-1">الاشتراك</div>
                        <div className="text-xl font-bold text-white">{lastAttendedMember.subscriptionType} شهر</div>
                      </div>
                      <div className="bg-secondary/50 p-4 rounded-xl border border-border">
                        <div className="text-sm text-muted-foreground mb-1">الحصص المتبقية</div>
                        <div className={`text-2xl font-bold ${lastAttendedMember.sessionsRemaining < 5 ? 'text-red-500' : 'text-green-500'}`}>
                          {lastAttendedMember.sessionsRemaining}
                        </div>
                      </div>
                      <div className="bg-secondary/50 p-4 rounded-xl border border-border">
                        <div className="text-sm text-muted-foreground mb-1">الأيام المتبقية</div>
                        <div className="text-xl font-bold text-white">{lastAttendedMember.daysRemaining} يوم</div>
                      </div>
                      <div className="bg-secondary/50 p-4 rounded-xl border border-border">
                         <div className="text-sm text-muted-foreground mb-1">الفرع</div>
                         <div className="text-lg font-bold text-white">
                           {lastAttendedMember.branch === "gamaliya" ? "الجمالية" : "الكردي"}
                         </div>
                      </div>
                    </div>

                    <div className="bg-green-950/30 border border-green-900/50 p-4 rounded-xl flex items-center gap-3 text-green-400">
                      <CheckCircle2 className="w-6 h-6" />
                      <span className="font-bold text-lg">تم تسجيل الحضور بنجاح</span>
                    </div>
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-muted-foreground/50">
                    <Dumbbell className="w-24 h-24 mb-4 opacity-20" />
                    <p className="text-xl font-medium">بانتظار تسجيل الدخول...</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* New Member Form */}
          {activeTab === "new-member" && (
            <div className="bg-card border border-border rounded-2xl shadow-2xl overflow-hidden">
              <div className="p-8 border-b border-border bg-secondary/30">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <UserPlus className="text-primary" />
                  بيانات الاشتراك الجديد
                </h3>
              </div>
              <div className="p-8">
                <form onSubmit={handleAddMember} className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <div>
                      <label className="block text-sm font-medium mb-2">الاسم الثلاثي</label>
                      <input 
                        required 
                        value={formData.name}
                        onChange={e => setFormData({...formData, name: e.target.value})}
                        className="w-full bg-secondary border border-border rounded-lg p-3 focus:border-primary focus:ring-1 focus:ring-primary outline-none" 
                        placeholder="ادخل الاسم بالكامل"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                         <label className="block text-sm font-medium mb-2">رقم الهاتف</label>
                         <input 
                           required 
                           type="tel"
                           value={formData.phone}
                           onChange={e => setFormData({...formData, phone: e.target.value})}
                           className="w-full bg-secondary border border-border rounded-lg p-3 focus:border-primary focus:ring-1 focus:ring-primary outline-none" 
                           placeholder="010xxxxxxxx"
                         />
                      </div>
                      <div>
                         <label className="block text-sm font-medium mb-2">تاريخ الميلاد</label>
                         <input 
                           type="date"
                           value={formData.dob}
                           onChange={e => setFormData({...formData, dob: e.target.value})}
                           className="w-full bg-secondary border border-border rounded-lg p-3 focus:border-primary focus:ring-1 focus:ring-primary outline-none" 
                         />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">كود اللاعب</label>
                      <select 
                        required 
                        value={formData.code}
                        onChange={e => setFormData({...formData, code: e.target.value})}
                        className="w-full bg-secondary border border-border rounded-lg p-3 focus:border-primary focus:ring-1 focus:ring-primary outline-none appearance-none"
                      >
                        <option value="">اختر كود متاح</option>
                        {availableCodes.map(code => (
                          <option key={code} value={code}>{code}</option>
                        ))}
                      </select>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium mb-2">صورة اللاعب (اختياري)</label>
                      <div className="relative">
                        <input 
                          type="file"
                          accept="image/*"
                          onChange={e => setFormData({...formData, image: e.target.files ? e.target.files[0] : null})}
                          className="hidden"
                          id="image-upload"
                        />
                        <label 
                          htmlFor="image-upload"
                          className="flex items-center justify-center w-full p-4 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary/50 transition-colors gap-2 text-muted-foreground"
                        >
                          <Upload className="w-5 h-5" />
                          {formData.image ? formData.image.name : "اضغط لرفع صورة"}
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium mb-2">مدة الاشتراك</label>
                        <select 
                          value={formData.months}
                          onChange={e => setFormData({...formData, months: e.target.value})}
                          className="w-full bg-secondary border border-border rounded-lg p-3 focus:border-primary focus:ring-1 focus:ring-primary outline-none"
                        >
                          <option value="1">شهر (30 يوم / 26 حصة)</option>
                          <option value="2">شهرين (60 يوم / 52 حصة)</option>
                          <option value="3">3 شهور (90 يوم / 78 حصة)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2">الفرع</label>
                        <select 
                          value={formData.branch}
                          onChange={e => setFormData({...formData, branch: e.target.value as any})}
                          className="w-full bg-secondary border border-border rounded-lg p-3 focus:border-primary focus:ring-1 focus:ring-primary outline-none"
                        >
                          <option value="gamaliya">الجمالية (350 ج.م)</option>
                          <option value="kurdi">الكردي (400 ج.م)</option>
                        </select>
                      </div>
                    </div>

                    <div className="bg-primary/10 border border-primary/20 rounded-xl p-4 space-y-4">
                       <div className="flex justify-between items-center text-sm">
                         <span>سعر الاشتراك:</span>
                         <span className="font-bold text-xl">{calculatePrice()} ج.م</span>
                       </div>
                       <div className="grid grid-cols-2 gap-4">
                         <div>
                           <label className="block text-xs font-medium mb-1">خصم إضافي</label>
                           <input 
                             type="number"
                             value={formData.discount}
                             onChange={e => setFormData({...formData, discount: e.target.value})}
                             className="w-full bg-background border border-border rounded p-2 text-sm"
                             placeholder="0"
                           />
                         </div>
                         <div>
                           <label className="block text-xs font-medium mb-1">المدفوع</label>
                           <input 
                             type="number"
                             value={formData.paid}
                             onChange={e => setFormData({...formData, paid: e.target.value})}
                             className="w-full bg-background border border-border rounded p-2 text-sm"
                             placeholder={calculatePrice().toString()}
                           />
                         </div>
                       </div>
                       <div className="pt-2 border-t border-primary/20 flex justify-between items-center">
                         <span>الإجمالي النهائي:</span>
                         <span className="font-bold text-2xl text-primary">
                           {calculatePrice() - (parseInt(formData.discount) || 0)} ج.م
                         </span>
                       </div>
                    </div>

                    <button type="submit" className="w-full bg-primary hover:bg-primary/90 text-white text-lg font-bold py-4 rounded-xl transition-all shadow-lg active:scale-[0.98]">
                      تأكيد الاشتراك وطباعة الكارت
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Members List */}
          {activeTab === "members" && (
            <div className="bg-card border border-border rounded-2xl shadow-2xl overflow-hidden">
               <div className="p-6 border-b border-border flex justify-between items-center">
                 <h3 className="text-xl font-bold">جميع الأعضاء ({members.length})</h3>
                 <button className="text-sm text-primary hover:underline">تصدير Excel</button>
               </div>
               <div className="overflow-x-auto">
                 <table className="w-full text-right">
                   <thead className="bg-secondary text-muted-foreground text-sm">
                     <tr>
                       <th className="p-4">الكود</th>
                       <th className="p-4">الاسم</th>
                       <th className="p-4">رقم الهاتف</th>
                       <th className="p-4">الفرع</th>
                       <th className="p-4">الاشتراك</th>
                       <th className="p-4">الحصص</th>
                       <th className="p-4">الحالة</th>
                     </tr>
                   </thead>
                   <tbody className="divide-y divide-border">
                     {members.map(member => (
                       <tr key={member.id} className="hover:bg-secondary/50 transition-colors">
                         <td className="p-4 font-mono font-bold">{member.code}</td>
                         <td className="p-4 font-medium">{member.name}</td>
                         <td className="p-4 text-muted-foreground">{member.phone}</td>
                         <td className="p-4">{member.branch === 'gamaliya' ? 'الجمالية' : 'الكردي'}</td>
                         <td className="p-4">{member.subscriptionType} شهر</td>
                         <td className="p-4">
                           <span className={`px-2 py-1 rounded text-xs font-bold ${member.sessionsRemaining < 5 ? 'bg-red-900/30 text-red-400' : 'bg-green-900/30 text-green-400'}`}>
                             {member.sessionsRemaining}
                           </span>
                         </td>
                         <td className="p-4">
                           <span className="px-2 py-1 rounded text-xs bg-green-900/30 text-green-400">نشط</span>
                         </td>
                       </tr>
                     ))}
                     {members.length === 0 && (
                       <tr>
                         <td colSpan={7} className="p-8 text-center text-muted-foreground">لا يوجد أعضاء مسجلين حالياً</td>
                       </tr>
                     )}
                   </tbody>
                 </table>
               </div>
            </div>
          )}

          {/* Search */}
          {activeTab === "search" && (
            <div className="space-y-6">
              <div className="bg-card border border-border p-8 rounded-2xl shadow-xl">
                <div className="relative">
                  <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input 
                    type="text" 
                    value={searchQuery}
                    className="w-full bg-secondary border-2 border-border rounded-xl p-4 pr-12 text-lg focus:border-primary focus:ring-4 focus:ring-primary/20 transition-all outline-none"
                    placeholder="ابحث بالاسم، الكود، أو رقم الهاتف..."
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredMembers.map(member => (
                  <div key={member.id} className="bg-card border border-border rounded-xl overflow-hidden hover:border-primary/50 transition-all group cursor-pointer" onClick={() => {
                    setLastAttendedMember(member);
                    setActiveTab('dashboard');
                  }}>
                    <div className="p-6">
                      <div className="flex justify-between items-start mb-4">
                        <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center text-xl font-bold text-primary overflow-hidden">
                          {member.image ? (
                            <img src={member.image} alt={member.name} className="w-full h-full object-cover" />
                          ) : (
                            member.name.charAt(0)
                          )}
                        </div>
                        <span className="font-mono font-bold text-muted-foreground">#{member.code}</span>
                      </div>
                      <h4 className="text-lg font-bold mb-1">{member.name}</h4>
                      <p className="text-sm text-muted-foreground mb-4">{member.phone}</p>
                      <div className="flex justify-between text-sm border-t border-border pt-4">
                        <span>{member.sessionsRemaining} حصة متبقية</span>
                        <span className={member.daysRemaining < 5 ? "text-red-400" : "text-green-400"}>{member.daysRemaining} يوم</span>
                      </div>
                    </div>
                    <div className="bg-secondary p-3 text-center text-sm font-medium group-hover:bg-primary group-hover:text-white transition-colors">
                      عرض التفاصيل
                    </div>
                  </div>
                ))}
                {filteredMembers.length === 0 && (
                  <div className="col-span-full text-center py-12 text-muted-foreground">
                    لا توجد نتائج مطابقة للبحث
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </main>
      <Toaster />
    </div>
  );
}

export default App;
