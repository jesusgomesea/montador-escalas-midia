// Logo da igreja nas duas versões; o CSS mostra a certa para o tema (claro: texto preto).
/* eslint-disable @next/next/no-img-element -- PNG pequeno e estático; next/image não acrescenta nada aqui */
export function Logo({ className = "h-12 w-auto" }: { className?: string }) {
  return (
    <>
      <img src="/marca/logo-tema-claro.png" alt="Igreja Batista Nacional de Teresina" width={520} height={156} className={`logo-claro ${className}`} />
      <img src="/marca/logo-tema-escuro.png" alt="Igreja Batista Nacional de Teresina" width={520} height={156} className={`logo-escuro ${className}`} />
    </>
  );
}
