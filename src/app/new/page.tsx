import type { Metadata } from "next";
import { NewMix } from "@/ui/screens/NewMix";

export const metadata: Metadata = { title: "Start a mix · Rally" };

export default function NewMixPage() {
  return <NewMix />;
}
