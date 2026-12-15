// Configuração central do portal. Troque aqui, não nas páginas.

// Contador de visitas (GoatCounter): o "código" é o começo do endereço do painel.
// Ex.: se o painel é https://avin.goatcounter.com, o código é 'avin'. Vazio = desligado.
const GOATCOUNTER_CODE = 'aventurasinacabadas';
// Comentários: escolha UM serviço em COMMENTS_PROVIDER ('disqus', 'commentbox' ou 'cusdis') e preencha o código dele.
// Vazio = comentários desligados. Veja docs/VISITAS_E_COMENTARIOS.md.
const COMMENTS_PROVIDER: 'disqus' | 'commentbox' | 'cusdis' = 'disqus';
const DISQUS_SHORTNAME = 'https-trodrigues1505-github-io-avin-site';
const COMMENTBOX_PROJECT_ID = ''; // "Project ID" do painel do CommentBox.io
const CUSDIS_APP_ID = ''; // "App ID" do painel do Cusdis (Embed Code)
export const SITE = {
  name: 'Aventuras Inacabadas',
  shortName: 'AVIN',
  description:
    'Material de RPG de mesa pronto para jogar: aventuras completas, personagens prontos, fichas e ferramentas para a sua mesa.',
  author: 'Thiago Rodrigues',
  lang: 'pt-BR',
  locale: 'pt_BR',
  // Link real, confirmado no blog atual (menu, rodapé e postagens).
  contactEmail: 'aventurasinacabadas@gmail.com',
  supportUrl: 'https://apoia.se/avin',
  oldBlogUrl: 'https://aventurasinacabadas.blogspot.com/',
  goatcounter: GOATCOUNTER_CODE || import.meta.env.PUBLIC_GOATCOUNTER || '',
  commentsProvider: COMMENTS_PROVIDER,
  disqusShortname: DISQUS_SHORTNAME || import.meta.env.PUBLIC_DISQUS_SHORTNAME || '',
  commentboxId: COMMENTBOX_PROJECT_ID || import.meta.env.PUBLIC_COMMENTBOX_ID || '',
  cusdisAppId: CUSDIS_APP_ID || import.meta.env.PUBLIC_CUSDIS_APP_ID || '',
};
export const COMMENTS_ON =
  COMMENTS_PROVIDER === 'disqus' ? !!SITE.disqusShortname : COMMENTS_PROVIDER === 'cusdis' ? !!SITE.cusdisAppId : !!SITE.commentboxId;

// Menu principal pelas categorias do site, cada uma um verbo: Artigos
// (pra ler), Biblioteca (pra baixar) e Na mesa (pra usar e pra jogar —
// Ferramentas e Jogos moram juntos lá, cada um com seu nome e sua seção).
// Aventuras sai do menu, mas a página continua existindo e é ligada da
// home, da Biblioteca e do rodapé.
export const NAV = [
  { label: 'Artigos', href: 'artigos/' },
  { label: 'Biblioteca', href: 'biblioteca/' },
  { label: 'Na mesa', href: 'na-mesa/' },
  { label: 'Sobre', href: 'sobre/' },
];
