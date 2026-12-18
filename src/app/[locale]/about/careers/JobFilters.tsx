// Filter Department / Location cho /careers (template 21) — page-local.
//
// 2 <select> trong 1 form GET: đổi lựa chọn là submit ngay
// (requestSubmit), URL đồng bộ ?department=&location= để chia sẻ link
// và quay lại vẫn giữ filter. Không có nút submit nên không cần thêm
// key i18n cho nút; cả 2 select luôn nằm trong form nên filter còn lại
// được giữ nguyên khi đổi 1 cái.
"use client";

export default function JobFilters({
  action,
  departments,
  locations,
  department,
  location,
  labels,
}: {
  action: string;
  departments: string[];
  locations: string[];
  department: string;
  location: string;
  labels: { department: string; location: string; all: string };
}) {
  return (
    <form method="get" action={action} className="flex min-w-80 flex-1 flex-wrap gap-3">
      <div className="flex min-w-55 flex-1 flex-col gap-1.5">
        <label htmlFor="j-dep" className="text-sm font-semibold text-ink">
          {labels.department}
        </label>
        <select
          id="j-dep"
          name="department"
          defaultValue={department}
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
          className="h-11 rounded-md border border-neutral-400 bg-white px-3 text-[15px] font-medium text-ink"
        >
          <option value="">{labels.all}</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>
      <div className="flex min-w-55 flex-1 flex-col gap-1.5">
        <label htmlFor="j-loc" className="text-sm font-semibold text-ink">
          {labels.location}
        </label>
        <select
          id="j-loc"
          name="location"
          defaultValue={location}
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
          className="h-11 rounded-md border border-neutral-400 bg-white px-3 text-[15px] font-medium text-ink"
        >
          <option value="">{labels.all}</option>
          {locations.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </div>
    </form>
  );
}
