"use client";
import { Textarea } from "@/components/ui/textarea";
import { mensagem, PERGUNTAS, type Perfil } from "@/lib/prospeccao";

export function PerfilCampos({ perfil, mudar }: { perfil: Perfil; mudar: (p: Perfil) => void }) {
  return (
    <div className="space-y-5">
      {PERGUNTAS.map((q) => <label key={q.id} className="block"><span className="text-sm font-medium">{q.pergunta}{q.id === "ruim" && <span className="font-normal text-muted-foreground"> (opcional)</span>}</span><Textarea className="mt-2" rows={2} maxLength={600} value={perfil[q.id]} onChange={(e) => mudar({ ...perfil, [q.id]: e.target.value })} /></label>)}
      <label className="block"><span className="text-sm font-medium">Como você começaria essa conversa?</span><span className="block text-sm text-muted-foreground">{"{nome}, {empresa} e {fato} são trocados em cada mensagem."}</span><Textarea className="mt-2" rows={2} maxLength={600} value={perfil.abertura} onChange={(e) => mudar({ ...perfil, abertura: e.target.value })} /></label>
      <p className="rounded-lg bg-secondary/60 p-3 text-sm"><span className="mb-1 block text-xs text-muted-foreground">Fica assim</span>{mensagem({ contato: "Marina Exemplo", empresa: "Casa Inventada", fato: "anunciou a segunda unidade" }, perfil.abertura)}</p>
    </div>
  );
}
