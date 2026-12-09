import { Badge } from "@/components/ui/badge";

interface StatusBadgeProps {
  id?: string;
  value: string;
}

const STYLE_MAP: Record<
  string,
  { label: string; className: string; iconClass?: string }
> = {
  active: {
    label: "ใช้งานอยู่",
    className: "border-transparent bg-[#17c653]/15 text-[#17c653]",
  },
  inactive: {
    label: "ปิดใช้งาน",
    className: "border-transparent bg-[#9a9cae]/15 text-[#9a9cae]",
  },
  completed: {
    label: "เรียนเสร็จสิ้น",
    className: "border-transparent bg-[#17c653]/15 text-[#17c653]",
    iconClass: "ri-check-line",
  },
  expired: {
    label: "หมดอายุ",
    className: "border-transparent bg-[#f6c000]/15 text-[#f6c000]",
  },
  cancelled: {
    label: "ยกเลิก",
    className: "border-transparent bg-[#f8285a]/15 text-[#f8285a]",
    iconClass: "ri-close-line",
  },
  scheduled: {
    label: "รอเข้าเรียน",
    className: "border-transparent bg-[#1b84ff]/15 text-[#1b84ff]",
    iconClass: "ri-time-line",
  },
  no_show: {
    label: "ไม่มาเรียน",
    className: "border-transparent bg-[#f8285a]/15 text-[#f8285a]",
    iconClass: "ri-close-line",
  },
  present: {
    label: "มาเรียน",
    className: "border-transparent bg-[#17c653]/15 text-[#17c653]",
    iconClass: "ri-check-line",
  },
  absent: {
    label: "ขาดเรียน",
    className: "border-transparent bg-[#f8285a]/15 text-[#f8285a]",
    iconClass: "ri-close-line",
  },
  late: {
    label: "มาสาย",
    className: "border-transparent bg-[#f6c000]/15 text-[#f6c000]",
    iconClass: "ri-alarm-warning-line",
  },
  excused: {
    label: "ลา",
    className: "border-transparent bg-[#9a9cae]/15 text-[#9a9cae]",
  },
  paid: {
    label: "ชำระเงินแล้ว",
    className: "border-transparent bg-[#17c653]/15 text-[#17c653]",
    iconClass: "ri-check-line",
  },
  voided: {
    label: "ยกเลิกแล้ว",
    className: "border-transparent bg-[#f8285a]/15 text-[#f8285a]",
    iconClass: "ri-forbid-line",
  },
  admin: {
    label: "Admin",
    className: "border-transparent bg-[#a855f7]/15 text-[#c084fc]",
  },
  teacher: {
    label: "ครูผู้สอน",
    className: "border-transparent bg-[#1b84ff]/15 text-[#1b84ff]",
  },
  staff: {
    label: "พนักงาน",
    className: "border-transparent bg-[#f6c000]/15 text-[#f6c000]",
  },
  student: {
    label: "นักเรียน",
    className: "border-transparent bg-[#17c653]/15 text-[#17c653]",
  },
};

export default function StatusBadge({ id, value }: StatusBadgeProps) {
  const cfg = STYLE_MAP[value] ?? {
    label: value,
    className: "border-transparent bg-[#9a9cae]/15 text-[#9a9cae]",
  };

  return (
    <Badge
      id={id}
      className={`music-school-badge music-school-badge--${value} ${cfg.className}`}
    >
      {cfg.iconClass && (
        <i
          id="music-school-status-badge-icon"
          className={`music-school-badge__icon ${cfg.iconClass} text-xs lg:text-sm leading-none`}
          aria-hidden="true"
        />
      )}
      {cfg.label}
    </Badge>
  );
}
