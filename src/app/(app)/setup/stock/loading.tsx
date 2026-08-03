import { PageSkeleton } from "@/components/skeleton";

export default function Loading() {
  return <PageSkeleton title="الرصيد الافتتاحي للمخزن" rows={10} shape="form" />;
}
