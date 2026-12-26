/** Adresse e-mail : trop longue pour la ligne, elle se coupe d'abord après « @ », pas au milieu du domaine. */
export function Email({ children }: { children: string }) {
  const at = children.lastIndexOf("@") + 1;
  return (
    <>
      {children.slice(0, at)}
      <wbr />
      {children.slice(at)}
    </>
  );
}
