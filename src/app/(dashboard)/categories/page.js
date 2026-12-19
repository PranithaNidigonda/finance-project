import { requireUserPage } from "@/lib/auth";
import { listCategories, listRules, getCategorizationStats } from "@/modules/categorization/service";
import { PageHeader } from "@/components/ui/PageHeader";
import CategoriesManager from "@/components/categories/CategoriesManager";

export const metadata = { title: "Categories" };
export const instant = false;

export default async function CategoriesPage() {
  const user = await requireUserPage();
  const [categories, rules, stats] = await Promise.all([
    listCategories(user._id),
    listRules(user._id),
    getCategorizationStats(user._id),
  ]);

  return (
    <>
      <PageHeader
        title="Categories"
        description="How your transactions are grouped, and the rules you've taught the app."
      />
      <CategoriesManager categories={categories} rules={rules} stats={stats} />
    </>
  );
}