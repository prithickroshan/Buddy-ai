"use client";

import { useParams } from "next/navigation";
import DevWorkspaceIDE from "@/components/builder/DevWorkspaceIDE";

export default function ProjectIDEPage() {
  const params = useParams();
  return <DevWorkspaceIDE projectId={params?.projectId} />;
}
