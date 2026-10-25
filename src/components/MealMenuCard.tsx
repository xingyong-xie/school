import type { MealType } from "@prisma/client";
import { ConfirmButton } from "@/components/ConfirmButton";
import { DiaryPhotoPicker } from "@/components/DiaryPhotoPicker";
import { MEAL_TYPE_LABELS } from "@/lib/constants";
import { MAX_MENU_PHOTOS, type MenuView } from "@/lib/meals";

export function MealMenuCard({
  classId,
  date,
  mealType,
  menu,
  saveAction,
  clearAction,
}: {
  classId: number;
  date: string;
  mealType: MealType;
  menu: MenuView | null;
  saveAction: (formData: FormData) => Promise<void>;
  clearAction: (formData: FormData) => Promise<void>;
}) {
  const label = MEAL_TYPE_LABELS[mealType];
  const photos = (menu?.photos ?? []).map((photo) => ({
    id: photo.id,
    url: photo.url,
  }));

  return (
    <section className="card meal-card">
      <div className="card-head">
        <h2>{label}</h2>
        <span className="muted small">
          {menu
            ? `${menu.updatedByName ?? "园务"} · ${menu.updatedAt.slice(0, 10)}`
            : "暂未发布"}
        </span>
      </div>

      <form action={saveAction} className="meal-form">
        <input type="hidden" name="classId" value={classId} />
        <input type="hidden" name="date" value={date} />
        <input type="hidden" name="mealType" value={mealType} />
        {photos.map((photo) => (
          <input
            key={photo.id}
            type="hidden"
            name="keepPhotoIds"
            value={photo.id}
          />
        ))}

        <label className="field">
          <span>菜单内容</span>
          <textarea
            name="content"
            rows={3}
            maxLength={500}
            defaultValue={menu?.content ?? ""}
            placeholder={`填写${label}内容，如：米饭、番茄炒蛋、时令水果`}
          />
        </label>

        <div className="field">
          <span>实拍照片</span>
          <DiaryPhotoPicker existing={photos} maxTotal={MAX_MENU_PHOTOS} />
        </div>

        <div className="form-actions">
          {menu ? (
            <ConfirmButton
              message={`确定清空「${label}」菜单和照片吗？`}
              className="btn btn-danger-ghost btn-sm"
              formAction={clearAction}
            >
              清空该餐
            </ConfirmButton>
          ) : null}
          <button type="submit" className="btn btn-primary btn-sm">
            保存{label}
          </button>
        </div>
      </form>
    </section>
  );
}
