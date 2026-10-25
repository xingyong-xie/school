const api = require("../../utils/api");
const auth = require("../../utils/auth");
const fmt = require("../../utils/format");
const labels = require("../../utils/labels");
const media = require("../../utils/media");

Page({
  data: {
    loading: true,
    error: "",
    children: [],
    childNames: [],
    childIndex: 0,
    date: fmt.todayString(),
    menu: null,
    menuMeals: [],
    record: null,
    stats: {
      menuText: "未分班",
      waterText: "—",
      napText: "—",
      moodText: "—",
    },
  },

  onLoad(options) {
    this.initialChildId =
      options && options.childId ? Number(options.childId) : null;
  },

  onShow() {
    if (!auth.ensureAuth()) return;
    if (!this.data.children.length) {
      this.loadChildren();
      return;
    }
    if (this.initialChildId) {
      const index = this.data.children.findIndex(
        (child) => child.id === this.initialChildId,
      );
      this.initialChildId = null;
      if (index >= 0 && index !== this.data.childIndex) {
        this.setData({ childIndex: index });
      }
    }
    this.load();
  },

  onPullDownRefresh() {
    const work = this.data.children.length ? this.load() : this.loadChildren();
    work.then(
      () => wx.stopPullDownRefresh(),
      () => wx.stopPullDownRefresh(),
    );
  },

  async loadChildren() {
    this.setData({ loading: true, error: "" });
    try {
      const data = await api.me();
      const children = data.children || [];
      let childIndex = 0;
      if (this.initialChildId) {
        const index = children.findIndex(
          (child) => child.id === this.initialChildId,
        );
        if (index >= 0) childIndex = index;
        this.initialChildId = null;
      }
      this.setData({
        children,
        childNames: children.map((child) => child.name),
        childIndex,
      });
      if (children.length) {
        await this.load();
      } else {
        this.setData({ loading: false });
      }
    } catch (err) {
      if (err.handled) return;
      this.setData({ error: err.message || "加载失败", loading: false });
    }
  },

  async load() {
    const child = this.data.children[this.data.childIndex];
    if (!child) {
      this.setData({ loading: false, menu: null, record: null, menuMeals: [] });
      return;
    }

    this.setData({ loading: true, error: "" });
    try {
      const data = await api.careRecord(child.id, this.data.date);
      const source = (data.menu && data.menu.meals) || {};
      const record = data.record || null;
      const menuMeals = labels.MEAL_TYPES.map((meal) => {
        const entry = source[meal.value];
        const key = meal.value.toLowerCase();
        return {
          type: meal.value,
          label: meal.label,
          content: (entry && entry.content) || "",
          photoUrls: entry
            ? media.resolveUrls(
                (entry.photos || []).map((photo) => photo.url),
              )
            : [],
          recordLabel: record ? record[key + "Label"] : null,
          recordTone: record ? record[key + "Tone"] : "gray",
        };
      });
      const stats = {
        menuText: data.menu && data.menu.className
          ? data.menu.className
          : "未分班",
        waterText:
          record && record.waterCups !== null && record.waterCups !== undefined
            ? record.waterCups + " 杯"
            : "—",
        napText: record && record.napStatusLabel ? record.napStatusLabel : "—",
        moodText: record && record.moodLabel ? record.moodLabel : "—",
      };
      this.setData({
        menu: data.menu || null,
        menuMeals,
        record,
        stats,
        loading: false,
      });
    } catch (err) {
      if (err.handled) return;
      this.setData({ error: err.message || "加载失败", loading: false });
    }
  },

  onChildChange(e) {
    this.setData({ childIndex: Number(e.detail.value) });
    this.load();
  },

  onDateChange(e) {
    this.setData({ date: e.detail.value });
    this.load();
  },

  onPhotoTap(e) {
    const mealIndex = Number(e.currentTarget.dataset.meal);
    const photoIndex = Number(e.currentTarget.dataset.photo);
    const meal = this.data.menuMeals[mealIndex];
    if (!meal || !meal.photoUrls.length) return;
    wx.previewImage({
      current: meal.photoUrls[photoIndex],
      urls: meal.photoUrls,
    });
  },

  retry() {
    if (this.data.children.length) this.load();
    else this.loadChildren();
  },
});
