const api = require("../../utils/api");
const auth = require("../../utils/auth");
const fmt = require("../../utils/format");
const labels = require("../../utils/labels");
const session = require("../../utils/session");

Page({
  data: {
    loading: true,
    error: "",
    saving: false,
    dirty: false,
    classes: [],
    selectedClassId: null,
    date: fmt.todayString(),
    mealSummary: [],
    students: [],
    summary: { total: 0, recorded: 0 },
    intakeChoices: labels.MEAL_INTAKE_OPTIONS,
    napChoices: labels.NAP_STATUS_OPTIONS,
    moodChoices: labels.CARE_MOOD_OPTIONS,
  },

  onLoad(options) {
    if (options && options.date) {
      this.setData({ date: options.date });
    }
  },

  onShow() {
    if (!auth.ensureAuth()) return;
    this.load();
  },

  onPullDownRefresh() {
    this.load().then(
      () => wx.stopPullDownRefresh(),
      () => wx.stopPullDownRefresh(),
    );
  },

  async load() {
    this.setData({ loading: !this.data.students.length, error: "" });
    try {
      const context = await session.ensureContext();
      if (!context.selectedClassId) {
        this.setData({
          classes: context.classes || [],
          selectedClassId: null,
          students: [],
          mealSummary: [],
          loading: false,
        });
        return;
      }

      const data = await api.mealDay(
        context.selectedClassId,
        this.data.date,
      );
      const meals = data.meals || {};
      const mealSummary = labels.MEAL_TYPES.map((meal) => {
        const entry = meals[meal.value];
        return {
          type: meal.value,
          label: meal.label,
          content: entry && entry.content ? entry.content : "",
          photoCount: entry && entry.photos ? entry.photos.length : 0,
        };
      });
      const students = (data.students || []).map((student) => {
        const record = student.record || {};
        return {
          ...student,
          mealRows: labels.MEAL_TYPES.map((meal) => ({
            key: meal.value,
            label: meal.label,
            value: record[meal.value.toLowerCase()] || "",
          })),
          draftWater:
            record.waterCups === null || record.waterCups === undefined
              ? ""
              : String(record.waterCups),
          draftNap: record.napStatus || "",
          draftNapNote: record.napNote || "",
          draftToilet:
            record.toiletCount === null || record.toiletCount === undefined
              ? ""
              : String(record.toiletCount),
          draftMood: record.mood || "",
          draftNote: record.note || "",
          recordedByName: record.recordedByName || "",
        };
      });

      this.setData({
        classes: data.classes || context.classes,
        selectedClassId: data.classId,
        date: data.date,
        mealSummary,
        students,
        summary: data.summary || { total: 0, recorded: 0 },
        dirty: false,
        loading: false,
      });
    } catch (err) {
      if (err.handled) return;
      this.setData({ error: err.message || "加载失败", loading: false });
    }
  },

  onClassChange(e) {
    session.selectClass(e.detail.classId);
    this.setData({ students: [], mealSummary: [] });
    this.load();
  },

  onDateChange(e) {
    this.setData({ date: e.detail.value, students: [], mealSummary: [] });
    this.load();
  },

  editMenu() {
    const classId = this.data.selectedClassId;
    if (!classId) return;
    wx.navigateTo({
      url:
        "/pages/meal-menu/meal-menu?classId=" +
        classId +
        "&date=" +
        encodeURIComponent(this.data.date),
    });
  },

  onIntakeTap(e) {
    const { student, meal, value } = e.currentTarget.dataset;
    this.setData({
      ["students[" + student + "].mealRows[" + meal + "].value"]: value,
      dirty: true,
    });
  },

  onNapTap(e) {
    const { student, value } = e.currentTarget.dataset;
    this.setData({
      ["students[" + student + "].draftNap"]: value,
      dirty: true,
    });
  },

  onMoodTap(e) {
    const { student, value } = e.currentTarget.dataset;
    this.setData({
      ["students[" + student + "].draftMood"]: value,
      dirty: true,
    });
  },

  onFieldInput(e) {
    const { index, field } = e.currentTarget.dataset;
    this.setData({
      ["students[" + index + "]." + field]: e.detail.value,
      dirty: true,
    });
  },

  mealValue(student, key) {
    const row = (student.mealRows || []).find((item) => item.key === key);
    return row && row.value ? row.value : null;
  },

  async onSave() {
    if (this.data.saving || !this.data.students.length) return;
    this.setData({ saving: true });
    try {
      const rows = this.data.students.map((student) => ({
        studentId: student.id,
        breakfast: this.mealValue(student, "BREAKFAST"),
        lunch: this.mealValue(student, "LUNCH"),
        dinner: this.mealValue(student, "DINNER"),
        snack: this.mealValue(student, "SNACK"),
        waterCups:
          student.draftWater === "" ? null : Number(student.draftWater),
        napStatus: student.draftNap || null,
        napNote: student.draftNapNote || null,
        toiletCount:
          student.draftToilet === "" ? null : Number(student.draftToilet),
        mood: student.draftMood || null,
        note: student.draftNote || null,
      }));
      await api.saveCare(
        this.data.selectedClassId,
        this.data.date,
        rows,
      );
      wx.showToast({ title: "生活记录已保存", icon: "success" });
      this.setData({ saving: false, dirty: false });
      await this.load();
    } catch (err) {
      this.setData({ saving: false });
      if (err.handled) return;
      wx.showToast({ title: err.message || "保存失败", icon: "none" });
    }
  },

  retry() {
    this.load();
  },
});
