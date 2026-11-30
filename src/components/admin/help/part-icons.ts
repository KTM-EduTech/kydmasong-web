import { BookIcon, Gears, GraduationCap, LifeBuoy, Rocket } from "@/components/icons";

/** Icons for the guide's parts, keyed by the "icon" value in docs/user-guide/guide.json. */
export const PART_ICONS: Record<string, typeof Rocket> = { rocket: Rocket, graduation: GraduationCap, book: BookIcon, lifebuoy: LifeBuoy, gears: Gears };
