export const DEPARTMENTS = ["CSE", "ECE", "EEE", "MECH", "CIVIL", "IT"];
export const YEARS = ["1", "2", "3", "4"];
export const SECTIONS = ["A", "B", "C"];

export interface Student {
  id: string;
  hallTicket: string;
  name: string;
  email: string;
  mobile: string;
  department: string;
  year: string;
  section: string;
  counselor: string;
  status: "Active" | "Inactive";
  attendance: number;
  todayStatus: "Present" | "Absent";
  counselingStatus?: string;
  counselingReasons?: string[];
}

export interface Counselor {
  id: string;
  empId: string;
  name: string;
  email: string;
  mobile: string;
  department: string;
  assigned: number;
  status: "Active" | "Inactive";
}

export interface Appointment {
  id: string;
  student: string;
  counselor: string;
  date: string;
  time: string;
  type: string;
  status: "Pending" | "Approved" | "Rejected" | "Completed" | "Rescheduled";
}

export interface Session {
  id: string;
  student: string;
  counselor: string;
  date: string;
  type: string;
  status: "Completed" | "Ongoing";
  remarks: string;
  discussion?: string;
  actionPlan?: string;
  createdAt?: string;
}

export interface Feedback {
  id: string;
  student: string;
  counselor: string;
  rating: number;
  comment: string;
  date: string;
  status: "Reviewed" | "New";
}

const first = ["Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Ishaan", "Krishna", "Ananya", "Diya", "Aadhya", "Kavya", "Riya", "Priya", "Meera", "Anika"];
const last = ["Sharma", "Verma", "Reddy", "Patel", "Kumar", "Rao", "Gupta", "Iyer", "Nair", "Menon", "Singh", "Das"];
const counselorNames = ["Dr. Ramesh Nair", "Dr. Sunita Rao", "Dr. Prakash Iyer", "Dr. Meena Kumari", "Dr. Arun Patel", "Dr. Kavita Menon"];

function pick<T>(arr: T[], i: number) { return arr[i % arr.length]; }

export const students: Student[] = Array.from({ length: 42 }, (_, i) => {
  const dept = pick(DEPARTMENTS, i);
  const yr = pick(YEARS, i);
  const name = `${pick(first, i)} ${pick(last, i + 3)}`;
  const att = 55 + ((i * 7) % 45);
  return {
    id: String(i + 1),
    hallTicket: `22${dept.slice(0, 2)}${String(1001 + i).padStart(4, "0")}`,
    name,
    email: name.toLowerCase().replace(" ", ".") + "@college.edu",
    mobile: `9${String(800000000 + i * 12345).slice(0, 9)}`,
    department: dept,
    year: yr,
    section: pick(SECTIONS, i),
    counselor: pick(counselorNames, i),
    status: i % 11 === 0 ? "Inactive" : "Active",
    attendance: att,
    todayStatus: i % 5 === 0 ? "Absent" : "Present",
  };
});

export const counselors: Counselor[] = counselorNames.map((n, i) => ({
  id: String(i + 1),
  empId: `EMP${String(2001 + i).padStart(4, "0")}`,
  name: n,
  email: n.toLowerCase().replace(/dr\. |\s/g, ".").replace(/^\./, "") + "@college.edu",
  mobile: `98${String(76543210 + i * 111).slice(0, 8)}`,
  department: pick(DEPARTMENTS, i),
  assigned: 6 + i * 2,
  status: "Active",
}));

export const appointments: Appointment[] = Array.from({ length: 14 }, (_, i) => ({
  id: `APT-${String(1001 + i).padStart(4, "0")}`,
  student: students[i].name,
  counselor: students[i].counselor,
  date: `2026-07-${String(20 + (i % 8)).padStart(2, "0")}`,
  time: `${9 + (i % 8)}:00`,
  type: pick(["Academic", "Personal", "Career", "Attendance"], i),
  status: pick(["Pending", "Approved", "Rejected", "Completed", "Rescheduled"], i) as Appointment["status"],
}));

export const sessions: Session[] = Array.from({ length: 18 }, (_, i) => ({
  id: `SES-${String(3001 + i).padStart(4, "0")}`,
  student: students[i].name,
  counselor: students[i].counselor,
  date: `2026-07-${String(10 + (i % 15)).padStart(2, "0")}`,
  type: pick(["Academic", "Personal", "Career", "Attendance"], i),
  status: i % 6 === 0 ? "Ongoing" : "Completed",
  remarks: "Progress noted. Follow-up scheduled.",
}));

export const feedbacks: Feedback[] = Array.from({ length: 12 }, (_, i) => ({
  id: `FB-${i + 1}`,
  student: students[i].name,
  counselor: students[i].counselor,
  rating: 3 + (i % 3),
  comment: pick([
    "Very helpful session, felt heard and supported.",
    "Counselor gave practical advice for my studies.",
    "Would like more follow-up sessions.",
    "Good listener, will attend again.",
  ], i),
  date: `2026-07-${String(5 + (i % 20)).padStart(2, "0")}`,
  status: i % 3 === 0 ? "New" : "Reviewed",
}));
