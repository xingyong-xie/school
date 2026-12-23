const LEAVE_TYPES = [
  { value: "SICK", label: "病假" },
  { value: "PERSONAL", label: "事假" },
  { value: "OTHER", label: "其他" },
];

const LEAVE_TYPE_LABELS = {
  SICK: "病假",
  PERSONAL: "事假",
  OTHER: "其他",
};

const LEAVE_STATUS_LABELS = {
  PENDING: "待审批",
  APPROVED: "已批准",
  REJECTED: "已驳回",
};

const ATTENDANCE_LABELS = {
  PRESENT: "出勤",
  LATE: "迟到",
  SICK: "病假",
  PERSONAL: "事假",
  ABSENT: "缺勤",
};

const FEE_STATUS = {
  PAID: { label: "已缴清", tone: "green" },
  PARTIAL: { label: "部分缴纳", tone: "amber" },
  UNPAID: { label: "未缴费", tone: "red" },
};

const MEAL_TYPES = [
  { value: "BREAKFAST", label: "早餐" },
  { value: "LUNCH", label: "午餐" },
  { value: "DINNER", label: "晚餐" },
  { value: "SNACK", label: "点心" },
];

const MEAL_TYPE_LABELS = {
  BREAKFAST: "早餐",
  LUNCH: "午餐",
  DINNER: "晚餐",
  SNACK: "点心",
};

const MEAL_INTAKE_LABELS = {
  FINISHED: "全部吃完",
  PARTIAL: "吃了部分",
  NONE: "未吃",
};

const MEAL_INTAKE_OPTIONS = [
  { value: "", label: "未记录" },
  { value: "FINISHED", label: "全部吃完" },
  { value: "PARTIAL", label: "吃了部分" },
  { value: "NONE", label: "未吃" },
];

const NAP_STATUS_LABELS = {
  SLEPT: "已入睡",
  SLEPT_LATE: "入睡较晚",
  AWAKE: "未入睡",
};

const NAP_STATUS_OPTIONS = [
  { value: "", label: "未记录" },
  { value: "SLEPT", label: "已入睡" },
  { value: "SLEPT_LATE", label: "入睡较晚" },
  { value: "AWAKE", label: "未入睡" },
];

const CARE_MOOD_LABELS = {
  HAPPY: "开心",
  CALM: "平静",
  ACTIVE: "活跃",
  TIRED: "疲惫",
  UNEASY: "情绪不稳",
};

const CARE_MOOD_OPTIONS = [
  { value: "", label: "未记录" },
  { value: "HAPPY", label: "开心" },
  { value: "CALM", label: "平静" },
  { value: "ACTIVE", label: "活跃" },
  { value: "TIRED", label: "疲惫" },
  { value: "UNEASY", label: "情绪不稳" },
];

module.exports = {
  LEAVE_TYPES,
  LEAVE_TYPE_LABELS,
  LEAVE_STATUS_LABELS,
  ATTENDANCE_LABELS,
  FEE_STATUS,
  MEAL_TYPES,
  MEAL_TYPE_LABELS,
  MEAL_INTAKE_LABELS,
  MEAL_INTAKE_OPTIONS,
  NAP_STATUS_LABELS,
  NAP_STATUS_OPTIONS,
  CARE_MOOD_LABELS,
  CARE_MOOD_OPTIONS,
};
