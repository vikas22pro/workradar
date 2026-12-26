import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
      <h1 className="text-[20px] font-semibold">This page isn&apos;t on your radar</h1>
      <p className="mt-2 text-[14px] text-ink-soft">The link may be out of date. Head back to your dashboard to see what needs you.</p>
      <Link href="/" className="btn btn-primary mt-5">Go to dashboard</Link>
    </div>
  );
}
