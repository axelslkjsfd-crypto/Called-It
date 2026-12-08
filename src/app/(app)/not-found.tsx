import Link from "next/link";
import { Empty } from "@/components/kit";

export default function NotFound() {
  return (
    <>
      <Empty>That page doesn&apos;t exist, or you&apos;re not in its group.</Empty>
      <Link href="/" className="text-center font-bold underline">
        Go home
      </Link>
    </>
  );
}
