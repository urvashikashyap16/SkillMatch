import { Binary, Database, Cpu, Network, Boxes, Globe, BookOpen } from "lucide-react";

const META = {
  "Data Structures": { short: "DS", icon: Binary },
  DBMS: { short: "DB", icon: Database },
  "Operating Systems": { short: "OS", icon: Cpu },
  "Computer Networks": { short: "CN", icon: Network },
  OOP: { short: "OO", icon: Boxes },
  "Web Development": { short: "WD", icon: Globe },
};

export function topicMeta(topic) {
  return META[topic] || { short: (topic || "?").slice(0, 2).toUpperCase(), icon: BookOpen };
}
