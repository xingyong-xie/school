import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser, teacherClassIds } from "@/lib/guards";
import { PageHeader } from "@/components/PageHeader";
import { Alert } from "@/components/Alert";
import { Badge } from "@/components/Badge";
import { EmptyState } from "@/components/EmptyState";
import { StatCard } from "@/components/StatCard";
import { MealMenuCard } from "@/components/MealMenuCard";
import { clearMenu, saveCare, saveMenu } from "@/actions/meals";
import {
  CARE_MOODS,
  CARE_MOOD_LABELS,
  MEAL_INTAKE_LABELS,
  MEAL_INTAKE_OPTIONS,
  MEAL_TYPES,
  MEAL_TYPE_LABELS,
  NAP_STATUSES,
  NAP_STATUS_LABELS,
} from "@/lib/constants";
import { fmtDateTime, isValidDateString, todayString } from "@/lib/format";
import { getIntParam, getParam, type SearchParams } from "@/lib/params";
import type { MenuView } from "@/lib/meals";
import { loadChildDay, loadClassDay } from "@/lib/services/meals";

export const dynamic = "force-dynamic";

const TONE_CLASS: Record<string, string> = {
  green: "select-green",
  amber: "select-amber",
  blue: "select-blue",
  red: "select-red",
  gray: "",
};

function MenuReadOnly({ menu }: { menu: MenuView | null }) {
  return (
    <div className="meal-readonly-content">
      {menu?.content ? (
        <p>{menu.content}</p>
      ) : menu?.photos.length ? null : (
        <p className="muted">暂未发布</p>
      )}
      {menu?.photos.length ? (
        <div className="diary-photos">
          {menu.photos.map((photo) => (
            <a
              key={photo.id}
              href={photo.url}
              target="_blank"
              rel="noreferrer"
            >
              <img
                src={photo.url}
                alt="菜单照片"
                className="diary-photo"
                loading="lazy"
              />
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default async function MealsPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const user = await requireUser();
  const error = getParam(searchParams, "error");
  const success = getParam(searchParams, "success");
  const today = todayString();
  const rawDate = getParam(searchParams, "date");
  const date = rawDate && isValidDateString(rawDate) ? rawDate : today;

  if (user.role === "PARENT") {
    const children = await prisma.student.findMany({
      where: { parentId: user.id },
      select: {
        id: true,
        name: true,
        class: { select: { name: true } },
      },
      orderBy: { name: "asc" },
    });
    const childId = getIntParam(searchParams, "childId");
    const selectedChild =
      children.find((child) => child.id === childId) ?? children[0] ?? null;
    const day = selectedChild
      ? await loadChildDay({
          user,
          studentId: selectedChild.id,
          date,
        })
      : null;
    const publishedMeals = day?.menu
      ? Object.values(day.menu.meals).filter(Boolean).length
      : 0;

    return (
      <>
        <PageHeader
          title="一日三餐"
          description="查看孩子在园的每日菜单、三餐表现和喝水午睡等生活记录。"
          actions={
            <Link href="/diaries" className="btn btn-secondary">
              成长日记
            </Link>
          }
        />
        <Alert error={error} success={success} />

        {!children.length ? (
          <div className="card">
            <EmptyState
              title="尚未关联孩子档案"
              description="请联系园务管理员绑定家长账号。"
            />
          </div>
        ) : (
          <>
            <div className="stats-grid">
              <StatCard
                label="今日菜单"
                value={`${publishedMeals}/4`}
                hint={day?.menu?.className ?? "未分班"}
                icon="▣"
              />
              <StatCard
                label="饮水"
                value={
                  day?.record?.waterCups != null
                    ? `${day.record.waterCups} 杯`
                    : "—"
                }
                icon="◌"
                tone="blue"
              />
              <StatCard
                label="午睡"
                value={day?.record?.napStatusLabel ?? "—"}
                icon="☾"
                tone="amber"
              />
              <StatCard
                label="情绪"
                value={day?.record?.moodLabel ?? "—"}
                icon="☺"
                tone="rose"
              />
            </div>

            <div className="card filter-card">
              <form method="get" className="filter-form">
                <label className="field compact">
                  <span>孩子</span>
                  <select name="childId" defaultValue={selectedChild?.id}>
                    {children.map((child) => (
                      <option key={child.id} value={child.id}>
                        {child.name}
                        {child.class?.name ? ` · ${child.class.name}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field compact">
                  <span>日期</span>
                  <input type="date" name="date" defaultValue={date} />
                </label>
                <div className="filter-actions">
                  <button type="submit" className="btn btn-primary btn-sm">
                    查询
                  </button>
                </div>
              </form>
            </div>

            <div className="meal-card-grid">
              {MEAL_TYPES.map((mealType) => (
                <section key={mealType} className="card meal-card">
                  <div className="card-head">
                    <h2>{MEAL_TYPE_LABELS[mealType]}</h2>
                  </div>
                  <MenuReadOnly menu={day?.menu?.meals[mealType] ?? null} />
                </section>
              ))}
            </div>

            <section className="card">
              <div className="card-head">
                <h2>生活记录</h2>
                <span className="muted small">{date}</span>
              </div>
              {day?.record ? (
                <>
                  <ul className="list">
                    {MEAL_TYPES.map((mealType) => {
                      const status =
                        mealType === "BREAKFAST"
                          ? day.record?.breakfast
                          : mealType === "LUNCH"
                            ? day.record?.lunch
                            : mealType === "DINNER"
                              ? day.record?.dinner
                              : day.record?.snack;
                      const tone =
                        mealType === "BREAKFAST"
                          ? day.record?.breakfastTone
                          : mealType === "LUNCH"
                            ? day.record?.lunchTone
                            : mealType === "DINNER"
                              ? day.record?.dinnerTone
                              : day.record?.snackTone;
                      return (
                        <li key={mealType} className="list-row">
                          <div className="list-main">
                            <div className="list-title">
                              {MEAL_TYPE_LABELS[mealType]}
                            </div>
                          </div>
                          <Badge tone={status ? tone : "gray"}>
                            {status
                              ? MEAL_INTAKE_LABELS[status]
                              : "未记录"}
                          </Badge>
                        </li>
                      );
                    })}
                    <li className="list-row">
                      <div className="list-main">
                        <div className="list-title">喝水</div>
                      </div>
                      <span className="muted">
                        {day.record.waterCups != null
                          ? `${day.record.waterCups} 杯`
                          : "未记录"}
                      </span>
                    </li>
                    <li className="list-row">
                      <div className="list-main">
                        <div className="list-title">午睡</div>
                        {day.record.napNote ? (
                          <div className="list-sub">{day.record.napNote}</div>
                        ) : null}
                      </div>
                      <Badge
                        tone={
                          day.record.napStatus ? day.record.napTone : "gray"
                        }
                      >
                        {day.record.napStatusLabel ?? "未记录"}
                      </Badge>
                    </li>
                    <li className="list-row">
                      <div className="list-main">
                        <div className="list-title">如厕</div>
                      </div>
                      <span className="muted">
                        {day.record.toiletCount != null
                          ? `${day.record.toiletCount} 次`
                          : "未记录"}
                      </span>
                    </li>
                    <li className="list-row">
                      <div className="list-main">
                        <div className="list-title">情绪</div>
                      </div>
                      <Badge
                        tone={day.record.mood ? day.record.moodTone : "gray"}
                      >
                        {day.record.moodLabel ?? "未记录"}
                      </Badge>
                    </li>
                  </ul>
                  {day.record.note ? (
                    <div className="meal-note">{day.record.note}</div>
                  ) : null}
                  <div className="footer-note muted small">
                    记录人：{day.record.recordedByName ?? "—"} ·{" "}
                    {fmtDateTime(day.record.updatedAt)}
                  </div>
                </>
              ) : (
                <EmptyState
                  title="老师暂未登记"
                  description="生活记录登记后会显示在这里。"
                />
              )}
            </section>
          </>
        )}
      </>
    );
  }

  const isAdmin = user.role === "ADMIN";
  const allowedClassIds = isAdmin ? null : await teacherClassIds(user.id);
  const classes = await prisma.schoolClass.findMany({
    where: isAdmin ? undefined : { id: { in: allowedClassIds ?? [] } },
    orderBy: { name: "asc" },
  });
  const selectedClassId =
    getIntParam(searchParams, "classId") ?? classes[0]?.id ?? null;
  const selectedClass =
    classes.find((item) => item.id === selectedClassId) ?? null;

  if (!selectedClass) {
    return (
      <>
        <PageHeader
          title="一日三餐"
          description="按班级维护每日菜单，并登记幼儿的用餐与生活情况。"
        />
        <Alert error={error} success={success} />
        <div className="card">
          <EmptyState
            title={isAdmin ? "请先创建班级" : "暂未分配班级"}
            description={
              isAdmin
                ? "前往班级管理创建班级并添加幼儿。"
                : "请联系园务管理员分配班级。"
            }
          />
        </div>
      </>
    );
  }

  const day = await loadClassDay({
    user,
    classId: selectedClass.id,
    date,
  });
  const publishedMeals = Object.values(day.meals).filter(Boolean).length;

  return (
    <>
      <PageHeader
        title="一日三餐"
        description="按班级维护每日菜单，并登记幼儿的用餐、喝水、午睡和如厕情况。"
        actions={
          <Link href="/students" className="btn btn-secondary">
            幼儿档案
          </Link>
        }
      />
      <Alert error={error} success={success} />

      <div className="stats-grid">
        <StatCard
          label="已发布菜单"
          value={`${publishedMeals}/4`}
          hint={selectedClass.name}
          icon="▣"
        />
        <StatCard
          label="已登记"
          value={`${day.summary.recorded} 人`}
          hint={`共 ${day.summary.total} 名幼儿`}
          icon="✓"
          tone="blue"
        />
        <StatCard
          label="待登记"
          value={`${day.summary.unrecorded} 人`}
          hint={date}
          icon="◷"
          tone="amber"
        />
        <StatCard
          label="餐次"
          value="早 / 午 / 晚 / 点心"
          hint="菜单按班级和日期保存"
          icon="☰"
          tone="rose"
        />
      </div>

      <div className="card filter-card">
        <form method="get" className="filter-form">
          <label className="field compact">
            <span>班级</span>
            <select name="classId" defaultValue={selectedClass.id}>
              {classes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field compact">
            <span>日期</span>
            <input type="date" name="date" defaultValue={date} />
          </label>
          <div className="filter-actions">
            <button type="submit" className="btn btn-secondary btn-sm">
              切换
            </button>
          </div>
        </form>
      </div>

      <div className="meal-card-grid">
        {MEAL_TYPES.map((mealType) => (
          <MealMenuCard
            key={mealType}
            classId={selectedClass.id}
            date={date}
            mealType={mealType}
            menu={day.meals[mealType]}
            saveAction={saveMenu}
            clearAction={clearMenu}
          />
        ))}
      </div>

      <form action={saveCare} className="card">
        <input type="hidden" name="classId" value={selectedClass.id} />
        <input type="hidden" name="date" value={date} />

        <div className="card-head">
          <h2>
            {selectedClass.name} · {date} 生活记录
          </h2>
          <div className="head-actions">
            <span className="muted small">
              {day.summary.total} 名幼儿
            </span>
            <button type="submit" className="btn btn-primary btn-sm">
              保存生活记录
            </button>
          </div>
        </div>

        {day.students.length ? (
          <div className="table-wrap">
            <table className="attendance-table care-table">
              <thead>
                <tr>
                  <th>学号</th>
                  <th>幼儿</th>
                  {MEAL_TYPES.map((mealType) => (
                    <th key={mealType}>{MEAL_TYPE_LABELS[mealType]}</th>
                  ))}
                  <th>喝水</th>
                  <th>午睡</th>
                  <th>如厕</th>
                  <th>情绪</th>
                  <th>备注</th>
                </tr>
              </thead>
              <tbody>
                {day.students.map((student) => {
                  const record = student.record;
                  const statuses: Record<
                    (typeof MEAL_TYPES)[number],
                    string | null | undefined
                  > = {
                    BREAKFAST: record?.breakfast,
                    LUNCH: record?.lunch,
                    DINNER: record?.dinner,
                    SNACK: record?.snack,
                  };
                  const tones: Record<string, string | undefined> = {
                    BREAKFAST: record?.breakfastTone,
                    LUNCH: record?.lunchTone,
                    DINNER: record?.dinnerTone,
                    SNACK: record?.snackTone,
                  };
                  const field = (mealType: string) =>
                    mealType.toLowerCase() as
                      | "breakfast"
                      | "lunch"
                      | "dinner"
                      | "snack";
                  return (
                    <tr key={student.id}>
                      <td className="mono">{student.studentNo}</td>
                      <td>
                        <div className="student-cell">
                          <span className="avatar small">
                            {student.name.slice(0, 1)}
                          </span>
                          {student.name}
                        </div>
                      </td>
                      {MEAL_TYPES.map((mealType) => {
                        const key = field(mealType);
                        return (
                          <td key={mealType}>
                            <select
                              name={`${key}_${student.id}`}
                              defaultValue={statuses[mealType] ?? ""}
                              className={`status-select ${TONE_CLASS[tones[mealType] ?? "gray"] ?? ""}`}
                            >
                              <option value="">未记录</option>
                              {MEAL_INTAKE_OPTIONS.map((status) => (
                                <option key={status} value={status}>
                                  {MEAL_INTAKE_LABELS[status]}
                                </option>
                              ))}
                            </select>
                          </td>
                        );
                      })}
                      <td>
                        <input
                          type="number"
                          name={`waterCups_${student.id}`}
                          min="0"
                          max="20"
                          defaultValue={record?.waterCups ?? ""}
                          placeholder="杯"
                          className="care-number"
                        />
                      </td>
                      <td>
                        <select
                          name={`napStatus_${student.id}`}
                          defaultValue={record?.napStatus ?? ""}
                          className={`status-select ${TONE_CLASS[record?.napTone ?? "gray"] ?? ""}`}
                        >
                          <option value="">未记录</option>
                          {NAP_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {NAP_STATUS_LABELS[status]}
                            </option>
                          ))}
                        </select>
                        <input
                          name={`napNote_${student.id}`}
                          maxLength={100}
                          defaultValue={record?.napNote ?? ""}
                          placeholder="午睡备注"
                          className="care-subinput"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          name={`toiletCount_${student.id}`}
                          min="0"
                          max="20"
                          defaultValue={record?.toiletCount ?? ""}
                          placeholder="次"
                          className="care-number"
                        />
                      </td>
                      <td>
                        <select
                          name={`mood_${student.id}`}
                          defaultValue={record?.mood ?? ""}
                          className={`status-select ${TONE_CLASS[record?.moodTone ?? "gray"] ?? ""}`}
                        >
                          <option value="">未记录</option>
                          {CARE_MOODS.map((mood) => (
                            <option key={mood} value={mood}>
                              {CARE_MOOD_LABELS[mood]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          name={`note_${student.id}`}
                          maxLength={500}
                          defaultValue={record?.note ?? ""}
                          placeholder="生活备注"
                          className="care-note-input"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="班级暂无幼儿"
            description="请先在幼儿档案中为该班分配幼儿。"
          />
        )}

        {day.students.length ? (
          <div className="form-actions">
            <button type="submit" className="btn btn-primary">
              保存 {date} 的生活记录
            </button>
          </div>
        ) : null}
      </form>
    </>
  );
}
