import { Harona } from "@/components/creations/harona";
import { HaronaFormes } from "@/components/creations/harona-formes";

const FORMES = "harona-vide";

export function HaronaSeul({ mot }: { mot: string }) {
  return (
    <>
      <HaronaFormes id={FORMES} />
      <Harona formes={FORMES} coloris="jaune" mot={mot} />
    </>
  );
}
