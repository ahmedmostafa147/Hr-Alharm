import { PageSkeleton } from "@/components/skeleton";

export default function Loading() {
  return <PageSkeleton title="الرئيسية" cards={4} rows={5} />;
}
