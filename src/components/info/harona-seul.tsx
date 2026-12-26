import { Harona, HaronaFormes } from "@/components/creations/harona";

const FORMES = "harona-vide";

export function HaronaSeul({ mot }: { mot: string }) {
  return (
    <>
      <HaronaFormes id={FORMES} />
      <Harona formes={FORMES} coloris="jaune" mot={mot} />
    </>
  );
}
