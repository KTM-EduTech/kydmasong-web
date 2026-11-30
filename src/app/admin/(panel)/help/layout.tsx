import { HelpShell } from "@/components/admin/help/HelpShell";
import { getGuideNav, getGuideSearch } from "@/lib/user-guide";
import "@/components/admin/help/guide.css";

/** Help & guides: the user guide generated from docs/user-guide (see docs/user-guide/README.md). */
export default function HelpLayout({ children }: { children: React.ReactNode }) {
  return (
    <HelpShell nav={getGuideNav()} search={getGuideSearch()}>
      {children}
    </HelpShell>
  );
}
