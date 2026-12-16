import { Construction } from "lucide-react";
import { Card, EmptyState, PageHeader } from "../components/ui";

export default function ComingSoon({ title, owner = "Your teammate" }) {
  return (
    <div className="px-4 py-6">
      <PageHeader title={title} />
      <Card>
        <EmptyState icon={Construction} title={`${title} is coming soon`} text={`${owner} can replace this page without changing the route map.`} />
      </Card>
    </div>
  );
}
