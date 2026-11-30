"use client";

export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main>
      <h1>Có lỗi xảy ra</h1>
      <p>Something went wrong. Please try again.</p>
      {error?.digest ? <p>Mã lỗi: {error.digest}</p> : null}
      <button type="button" onClick={reset}>
        Thử lại
      </button>
    </main>
  );
}