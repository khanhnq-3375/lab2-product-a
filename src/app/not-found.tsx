import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-xl font-bold">ページが見つかりません</h1>
      <p className="mt-4"><Link href="/" className="link">ホームへ戻る</Link></p>
    </main>
  );
}
