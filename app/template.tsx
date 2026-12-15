/** Transition d'entrée de page (re-montée à chaque navigation) : fondu + montée de 8 px, 700 ms expo-out. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-page-in">{children}</div>;
}
