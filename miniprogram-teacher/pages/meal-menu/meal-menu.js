const api = require("../../utils/api");
const auth = require("../../utils/auth");
const diaries = require("../../utils/diaries");
const fmt = require("../../utils/format");
const labels = require("../../utils/labels");
const media = require("../../utils/media");
const session = require("../../utils/session");

const MAX_PHOTOS = 3;

Page({
  data: {
    loading: true,
    error: "",
    className: "",
    date: fmt.todayString(),
    meals: [],
    maxPhotos: MAX_PHOTOS,
  },

  onLoad(options) {
    this.localCounter = 0;
    this.classId =
      options && options.classId ? Number(options.classId) : null;
    this.date =
      options && options.date ? decodeURIComponent(options.date) : null;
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
    this.setData({ loading: true, error: "" });
    try {
      const context = await session.ensureContext();
      const classId = this.classId || context.selectedClassId;
      if (!classId) {
        this.setData({
          loading: false,
          error: "暂未分配班级，请联系园务管理员",
          className: "",
          meals: [],
        });
        return;
      }
      this.classId = classId;
      const date = this.date || this.data.date;
      const data = await api.mealDay(classId, date);
      const source = data.meals || {};
      const meals = labels.MEAL_TYPES.map((meal) => {
        const entry = source[meal.value];
        const photos = ((entry && entry.photos) || []).map((photo) => ({
          id: photo.id,
          url: media.resolveMediaUrl(photo.url),
        }));
        return {
          type: meal.value,
          label: meal.label,
          content: (entry && entry.content) || "",
          photos,
          localPhotos: [],
          totalPhotos: photos.length,
          saving: false,
        };
      });

      this.date = date;
      this.setData({
        className: data.className || "",
        date,
        meals,
        loading: false,
      });
    } catch (err) {
      if (err.handled) return;
      this.setData({ error: err.message || "加载失败", loading: false });
    }
  },

  onDateChange(e) {
    this.date = e.detail.value;
    this.setData({ date: this.date });
    this.load();
  },

  onContentInput(e) {
    const index = Number(e.currentTarget.dataset.index);
    this.setData({
      ["meals[" + index + "].content"]: e.detail.value,
    });
  },

  async onAddPhoto(e) {
    const index = Number(e.currentTarget.dataset.index);
    const meal = this.data.meals[index];
    if (!meal) return;
    const remaining = MAX_PHOTOS - meal.totalPhotos;
    if (remaining <= 0) return;
    try {
      const tempFiles = await diaries.chooseImages(remaining);
      const localPhotos = meal.localPhotos.slice();
      for (const file of tempFiles) {
        if (file.size && file.size > diaries.MAX_PHOTO_BYTES) {
          wx.showToast({ title: "每张照片不能超过 2MB", icon: "none" });
          continue;
        }
        this.localCounter += 1;
        localPhotos.push({
          key: "local-" + this.localCounter,
          tempFilePath: file.tempFilePath,
        });
      }
      this.setData({
        ["meals[" + index + "].localPhotos"]: localPhotos,
        ["meals[" + index + "].totalPhotos"]:
          meal.photos.length + localPhotos.length,
      });
    } catch (err) {
      if (err.errMsg && err.errMsg.indexOf("cancel") >= 0) return;
      wx.showToast({ title: "选择照片失败", icon: "none" });
    }
  },

  previewExisting(e) {
    const index = Number(e.currentTarget.dataset.meal);
    const meal = this.data.meals[index];
    if (!meal) return;
    const urls = meal.photos.map((photo) => photo.url);
    const current = Number(e.currentTarget.dataset.photo);
    wx.previewImage({ current: urls[current], urls });
  },

  previewLocal(e) {
    const index = Number(e.currentTarget.dataset.meal);
    const meal = this.data.meals[index];
    if (!meal) return;
    const urls = meal.localPhotos.map((photo) => photo.tempFilePath);
    const key = e.currentTarget.dataset.photo;
    const currentIndex = meal.localPhotos.findIndex(
      (photo) => photo.key === key,
    );
    wx.previewImage({ current: urls[currentIndex], urls });
  },

  onRemoveLocal(e) {
    const index = Number(e.currentTarget.dataset.meal);
    const key = e.currentTarget.dataset.photo;
    const meal = this.data.meals[index];
    if (!meal) return;
    const localPhotos = meal.localPhotos.filter(
      (photo) => photo.key !== key,
    );
    this.setData({
      ["meals[" + index + "].localPhotos"]: localPhotos,
      ["meals[" + index + "].totalPhotos"]:
        meal.photos.length + localPhotos.length,
    });
  },

  onRemoveExisting(e) {
    const index = Number(e.currentTarget.dataset.meal);
    const photoId = Number(e.currentTarget.dataset.photo);
    const meal = this.data.meals[index];
    if (!meal) return;
    wx.showModal({
      title: "移除照片",
      content: "确定移除这张菜单照片吗？",
      confirmText: "移除",
      confirmColor: "#b34242",
      success: async (res) => {
        if (!res.confirm) return;
        try {
          await api.removeMealMenuPhoto(photoId);
          const photos = meal.photos.filter((photo) => photo.id !== photoId);
          this.setData({
            ["meals[" + index + "].photos"]: photos,
            ["meals[" + index + "].totalPhotos"]:
              photos.length + meal.localPhotos.length,
          });
          wx.showToast({ title: "照片已移除", icon: "success" });
        } catch (err) {
          if (err.handled) return;
          wx.showToast({
            title: err.message || "移除失败",
            icon: "none",
          });
        }
      },
    });
  },

  async onSave(e) {
    const index = Number(e.currentTarget.dataset.index);
    const meal = this.data.meals[index];
    if (!meal || meal.saving) return;
    this.setData({ ["meals[" + index + "].saving"]: true });
    try {
      await api.saveMealMenu({
        classId: this.classId,
        date: this.data.date,
        mealType: meal.type,
        content: meal.content,
        keepPhotoIds: meal.photos.map((photo) => photo.id),
      });
      for (const file of meal.localPhotos) {
        const dataBase64 = await diaries.readBase64(file.tempFilePath);
        await api.addMealMenuPhoto({
          classId: this.classId,
          date: this.data.date,
          mealType: meal.type,
          dataBase64,
        });
      }
      wx.showToast({ title: "菜单已保存", icon: "success" });
      await this.load();
    } catch (err) {
      this.setData({ ["meals[" + index + "].saving"]: false });
      if (err.handled) return;
      wx.showModal({
        title: "保存结果",
        content:
          (err.message || "保存失败") +
          "。文字可能已保存，请重新进入页面确认照片是否上传。",
        showCancel: false,
        confirmText: "知道了",
        success: () => this.load(),
      });
    }
  },

  retry() {
    this.load();
  },
});
