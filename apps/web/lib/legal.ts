import type { Locale } from "@/lib/copy";
import { CONTACT } from "@/lib/contact";

/**
 * ⚖️ THE PRIVACY POLICY AND THE TERMS OF USE (legal audit 2026-12-23, finding 1).
 *
 * Long-form legal text lives here rather than in `lib/copy.ts`: it is two
 * documents, not interface strings, and the copy dictionary's job is to stay
 * scannable. Both languages are kept side by side so a change to one is made
 * to the other in the same diff.
 *
 * 🚨 These texts describe what the code REALLY does. When a data flow changes
 * (a new processor, a new field, a new tracker, an embedded player), this file
 * changes in the same commit, in both languages, and `LEGAL_UPDATED` moves.
 * The facts behind each line: `dev-stack/legal/audits/comedy-club-community.md`
 * (section 2) and `dev-stack/legal/02-vendor-obligations.md`.
 *
 * 🚨 YouTube API Services wording (Developer Policies III.A.1 / III.A.2) is
 * mandatory: keep the ToS link, the "agree to be bound" sentence and the Google
 * Privacy Policy link, in both languages.
 */

export const LEGAL_UPDATED = "2026-12-23";

export type Inline = string | { href: string; text: string };
export type Block = { p: Inline[] } | { list: Inline[][] };

export interface LegalSection {
  id: string;
  heading: string;
  blocks: Block[];
}

export interface LegalDocument {
  title: string;
  description: string;
  sections: LegalSection[];
}

const EMAIL = CONTACT.email;
const mail: Inline = { href: `mailto:${EMAIL}`, text: EMAIL };

const YT_TERMS: Inline = {
  href: "https://www.youtube.com/t/terms",
  text: "https://www.youtube.com/t/terms",
};
const GOOGLE_PRIVACY: Inline = {
  href: "https://policies.google.com/privacy",
  text: "https://policies.google.com/privacy",
};
const GOOGLE_PERMISSIONS: Inline = {
  href: "https://security.google.com/settings/security/permissions",
  text: "https://security.google.com/settings/security/permissions",
};
const CPDP: Inline = { href: "https://www.cpdp.bg", text: "www.cpdp.bg" };
const CRC: Inline = { href: "https://crc.bg", text: "crc.bg" };
const PRIVACY_LINK_EN: Inline = { href: "/privacy", text: "privacy policy" };
const PRIVACY_LINK_BG: Inline = { href: "/privacy", text: "политиката за поверителност" };
const TERMS_LINK_EN: Inline = { href: "/terms", text: "terms of use" };
const TERMS_LINK_BG: Inline = { href: "/terms", text: "условията за ползване" };

// ---------------------------------------------------------------------------
// Privacy policy - English
// ---------------------------------------------------------------------------

const privacyEn: LegalDocument = {
  title: "Privacy policy",
  description:
    "What Comedy Club Community stores about visitors, members and the people in the episodes, who receives it, and your rights.",
  sections: [
    {
      id: "controller",
      heading: "Who is responsible",
      blocks: [
        {
          p: [
            "Comedy Club Community (comedycommunity.club) is an unofficial, non-commercial fan project run by Demetrios Vlassis, a private individual in Sofia, Bulgaria. He is the controller of your personal data under the EU General Data Protection Regulation (GDPR) and the Bulgarian Personal Data Protection Act. For anything in this policy write to ",
            mail,
            ". You get an answer within one month.",
          ],
        },
      ],
    },
    {
      id: "visitors",
      heading: "When you visit without an account",
      blocks: [
        {
          list: [
            [
              "Hosting. Your browser sends its IP address and browser details with every request. Vercel (website) and Railway (API) keep short server logs for security and operation. Legal basis: our legitimate interest in running a working and secure site (GDPR Art. 6(1)(f)).",
            ],
            [
              "Page statistics. Vercel Web Analytics counts page views without cookies. It works with a hash of the request that is thrown away after 24 hours, so it cannot recognise you from one day to the next. Legal basis: legitimate interest (Art. 6(1)(f)).",
            ],
            [
              "Images. Episode thumbnails and channel pictures load straight from Google's servers (img.youtube.com, i.ytimg.com, yt3.googleusercontent.com), so your browser sends its IP address to Google when it shows them. Legal basis: legitimate interest in showing each video's own picture (Art. 6(1)(f)).",
            ],
            [
              "Sign-in service. The sign-in script from Clerk loads on every page so that members stay signed in. Clerk and its bot protection (Cloudflare) receive your IP address and may set the cookies listed below.",
            ],
            [
              "Your device. Your language choice is kept in the cookie ccc_locale (one year, only after you change the language). Recent searches, recently opened episodes, unsent drafts and the theme stay in your browser's local storage and never reach us.",
            ],
          ],
        },
        {
          p: [
            "We use no advertising, no tracking cookies and no social media pixels, so there is no cookie banner. The cookies that exist are needed for the site to work.",
          ],
        },
      ],
    },
    {
      id: "members",
      heading: "When you have an account",
      blocks: [
        {
          list: [
            [
              "Account. Clerk runs sign-up and sign-in. We receive your email address, a user id and, if you sign in with Google, your name and profile picture. Clerk keeps your password (only as a hash), your sessions and the device details it needs to keep the account safe. Legal basis: the contract you accept by creating an account (Art. 6(1)(b)).",
            ],
            [
              "Private things. Your ratings, watch history with notes, favourites and private labels. Only you see them; ratings count in public averages without your name. Legal basis: contract.",
            ],
            [
              "Memberships. The paid YouTube channel memberships you say you hold, and a screenshot if you upload one as proof. Only you and the admins see them. Legal basis: contract.",
            ],
            [
              "Public things. Your display name and the moments, topic labels and comments you post are PUBLIC: anyone can read them and search engines can index the episode pages they appear on. Your display name comes from your sign-in account (for example your Google name), or is a neutral name like member-3f9a1c if there is none. You can change it at any time on your profile. Your email address is never shown.",
            ],
          ],
        },
      ],
    },
    {
      id: "reports",
      heading: "Reports and moderation",
      blocks: [
        {
          p: [
            "Anyone can report content, with or without an account. We store the report, its category and your text, and, if you are not signed in, the email address and name you give so that we can answer. Only moderators see them. If we hide or remove content or suspend an account, we keep a record of the decision and its reason and show it to the person concerned. Legal basis: our legal duty to handle notices under the EU Digital Services Act (Art. 6(1)(c)) and our legitimate interest in keeping the site safe (Art. 6(1)(f)). Sign-in attempts to the admin area are logged with IP address and browser, for security.",
          ],
        },
      ],
    },
    {
      id: "people-in-episodes",
      heading: "People who appear in the episodes",
      blocks: [
        {
          p: [
            "The catalogue names hosts and guests and keeps transcripts of what is said in the episodes, taken from the captions YouTube publishes, so that public episodes can be found by what was said in them. Members add moments and topic labels. Legal basis: legitimate interest in making public episodes findable (Art. 6(1)(f)). If you appear in an episode and want your name, a moment, a label or a transcript removed or corrected, write to ",
            mail,
            ". We answer within one month.",
          ],
        },
      ],
    },
    {
      id: "youtube",
      heading: "YouTube API Services",
      blocks: [
        {
          p: [
            "This site uses YouTube API Services to get episode titles, descriptions, thumbnails and view, like and comment counts. By using this site you agree to be bound by the YouTube Terms of Service: ",
            YT_TERMS,
            ". Google's Privacy Policy covers what YouTube does with data: ",
            GOOGLE_PRIVACY,
            ".",
          ],
        },
        {
          p: [
            "We do not access your YouTube or Google account through the YouTube API and we store no data about you from it. Data from the YouTube API is refreshed or deleted at least every 30 days, and videos that are no longer on YouTube are removed. There is no embedded YouTube player: a video opens on youtube.com only when you click it. If you signed in with Google, you can withdraw this site's access to your Google account at any time at ",
            GOOGLE_PERMISSIONS,
            ".",
          ],
        },
      ],
    },
    {
      id: "recipients",
      heading: "Who receives data, and where",
      blocks: [
        {
          list: [
            [
              "Clerk, Inc. (USA): accounts and sign-in. Clerk has no servers in the EU. It processes data for us under its data processing agreement; transfers to the USA rely on the EU-US Data Privacy Framework (Clerk is certified) and the EU standard contractual clauses. Cookies: __session, __client, __client_uat and Cloudflare's __cf_bm.",
            ],
            [
              "Cloudflare, Inc. (USA): bot protection for the sign-in service, including the Turnstile check at sign-up. Transfers rely on the EU-US Data Privacy Framework.",
            ],
            [
              "Google (Ireland and USA): serves the images above and, if you choose Google sign-in, tells Clerk your name, email address and picture. Google is responsible for your Google account itself.",
            ],
            [
              "Vercel Inc. (USA): hosts the website and runs the page statistics. The website's server code runs in the USA. Transfers rely on the EU standard contractual clauses and the EU-US Data Privacy Framework.",
            ],
            [
              "Railway Corporation (USA): hosts the API, the database and the search engine (Meilisearch, which we run ourselves at Railway). The servers are in Railway's US West region. Transfers rely on the EU-US Data Privacy Framework and the EU standard contractual clauses.",
            ],
          ],
        },
        { p: ["We do not sell or rent data, and we do not share it with anyone else unless the law requires it."] },
      ],
    },
    {
      id: "retention",
      heading: "How long we keep it",
      blocks: [
        {
          list: [
            ["Account data: until you delete your account. Deleting it removes your profile, ratings, history, favourites, labels, comments, memberships and screenshots at once, and the sign-in account at Clerk too."],
            ["Moments and topic labels you added stay on the site without your name after you delete the account, because other members built on them. Ask us if you want them removed as well."],
            ["Reports and moderation decisions: as long as needed to handle them and to show how they were handled."],
            ["Hosting logs: the hosts' own short periods (days to a few weeks)."],
            ["Data from the YouTube API: at most 30 days before it is refreshed or deleted."],
          ],
        },
      ],
    },
    {
      id: "rights",
      heading: "Your rights",
      blocks: [
        {
          p: [
            "You can ask to see, correct, delete, limit or take away your data, and object to processing based on legitimate interest (GDPR Art. 15 to 21). Signed-in members can do the most common two themselves on their profile page: Download my data and Delete my account. For everything else write to ",
            mail,
            ". You may also complain to the Bulgarian Commission for Personal Data Protection (2 Prof. Tsvetan Lazarov Blvd, Sofia 1592, kzld@cpdp.bg, ",
            CPDP,
            ") or to the authority where you live.",
          ],
        },
      ],
    },
    {
      id: "age",
      heading: "Age",
      blocks: [
        {
          p: [
            "Accounts are for people aged 16 or older. If we learn that an account belongs to someone younger, we delete it.",
          ],
        },
      ],
    },
    {
      id: "changes",
      heading: "Changes",
      blocks: [
        {
          p: [
            "When this policy changes, the date at the top changes too; members are told on the site about important changes. This policy exists in Bulgarian and English; if they differ, the Bulgarian text prevails. See also the ",
            TERMS_LINK_EN,
            ".",
          ],
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// Privacy policy - Bulgarian
// ---------------------------------------------------------------------------

const privacyBg: LegalDocument = {
  title: "Политика за поверителност",
  description:
    "Какво съхранява Comedy Club Community за посетителите, членовете и хората в епизодите, кой го получава и какви са правата ви.",
  sections: [
    {
      id: "controller",
      heading: "Кой отговаря",
      blocks: [
        {
          p: [
            "Comedy Club Community (comedycommunity.club) е неофициален, нетърговски фен проект, поддържан от Деметриос Власис (Demetrios Vlassis), физическо лице в София, България. Той е администратор на личните ви данни по Общия регламент относно защитата на данните (GDPR) и Закона за защита на личните данни. За всичко в тази политика пишете на ",
            mail,
            ". Ще получите отговор до един месец.",
          ],
        },
      ],
    },
    {
      id: "visitors",
      heading: "Когато разглеждате без профил",
      blocks: [
        {
          list: [
            [
              "Хостинг. С всяка заявка браузърът ви изпраща IP адреса си и данни за браузъра. Vercel (сайтът) и Railway (API) пазят кратки сървърни логове за сигурност и работа. Основание: законният ни интерес сайтът да работи и да е сигурен (чл. 6, пар. 1, буква е) от GDPR).",
            ],
            [
              "Статистика на страниците. Vercel Web Analytics брои посещенията без бисквитки. Работи с хеш на заявката, който се изтрива след 24 часа, така че не може да ви разпознае от един ден на друг. Основание: законен интерес (чл. 6, пар. 1, буква е)).",
            ],
            [
              "Изображения. Миниатюрите на епизодите и снимките на каналите се зареждат директно от сървърите на Google (img.youtube.com, i.ytimg.com, yt3.googleusercontent.com), така че браузърът ви изпраща IP адреса си на Google, когато ги показва. Основание: законен интерес да показваме собствената снимка на всеки клип (чл. 6, пар. 1, буква е)).",
            ],
            [
              "Услуга за вход. Скриптът за вход на Clerk се зарежда на всяка страница, за да остават членовете влезли. Clerk и неговата защита от ботове (Cloudflare) получават IP адреса ви и може да поставят бисквитките, изброени по-долу.",
            ],
            [
              "Вашето устройство. Изборът на език се пази в бисквитката ccc_locale (една година, само след като смените езика). Последните търсения, последно отваряните епизоди, неизпратените чернови и темата остават в локалното хранилище на браузъра ви и не стигат до нас.",
            ],
          ],
        },
        {
          p: [
            "Не използваме реклами, проследяващи бисквитки и пиксели на социални мрежи, затова няма банер за бисквитки. Бисквитките, които има, са нужни, за да работи сайтът.",
          ],
        },
      ],
    },
    {
      id: "members",
      heading: "Когато имате профил",
      blocks: [
        {
          list: [
            [
              "Профил. Clerk управлява регистрацията и входа. Ние получаваме имейл адреса ви, идентификатор и, ако влезете с Google, името и снимката ви. Clerk пази паролата ви (само като хеш), сесиите и данните за устройството, нужни за сигурността на профила. Основание: договорът, който приемате със създаването на профил (чл. 6, пар. 1, буква б)).",
            ],
            [
              "Лични неща. Оценките, историята на гледане с бележки, любимите и личните етикети. Виждате ги само вие; оценките влизат в публичните средни без името ви. Основание: договор.",
            ],
            [
              "Членства. Платените членства в YouTube канали, които заявите, и снимка на екрана, ако качите такава като доказателство. Виждате ги само вие и администраторите. Основание: договор.",
            ],
            [
              "Публични неща. Показваното ви име и моментите, етикетите на теми и коментарите, които публикувате, са ПУБЛИЧНИ: всеки може да ги прочете и търсачките може да индексират страниците на епизодите, на които се появяват. Показваното име идва от профила ви за вход (например името ви в Google) или е неутрално име като member-3f9a1c, ако няма такова. Можете да го смените по всяко време от профила си. Имейл адресът ви никога не се показва.",
            ],
          ],
        },
      ],
    },
    {
      id: "reports",
      heading: "Сигнали и модерация",
      blocks: [
        {
          p: [
            "Всеки може да подаде сигнал за съдържание, със или без профил. Пазим сигнала, категорията и текста ви, а ако не сте влезли, и имейла и името, които посочите, за да можем да отговорим. Виждат ги само модераторите. Ако скрием или премахнем съдържание или спрем профил, пазим запис на решението и причината и го показваме на засегнатия. Основание: законовото ни задължение да обработваме уведомления по Акта за цифровите услуги на ЕС (чл. 6, пар. 1, буква в)) и законният ни интерес сайтът да е безопасен (чл. 6, пар. 1, буква е)). Опитите за вход в администраторската част се записват с IP адрес и браузър, за сигурност.",
          ],
        },
      ],
    },
    {
      id: "people-in-episodes",
      heading: "Хората, които участват в епизодите",
      blocks: [
        {
          p: [
            "Каталогът посочва водещите и гостите и пази текстове на казаното в епизодите, взети от субтитрите, които YouTube публикува, за да могат публичните епизоди да се намират по казаното в тях. Членовете добавят моменти и етикети на теми. Основание: законен интерес публичните епизоди да могат да се намират (чл. 6, пар. 1, буква е)). Ако участвате в епизод и искате името ви, момент, етикет или текст да бъдат премахнати или поправени, пишете на ",
            mail,
            ". Отговаряме до един месец.",
          ],
        },
      ],
    },
    {
      id: "youtube",
      heading: "YouTube API Services",
      blocks: [
        {
          p: [
            "Този сайт използва YouTube API Services, за да получава заглавията, описанията, миниатюрите и броя гледания, харесвания и коментари на епизодите. Като използвате сайта, вие се съгласявате да бъдете обвързани от Общите условия на YouTube: ",
            YT_TERMS,
            ". За това какво прави YouTube с данните се прилага Политиката за поверителност на Google: ",
            GOOGLE_PRIVACY,
            ".",
          ],
        },
        {
          p: [
            "Не достъпваме профила ви в YouTube или Google чрез YouTube API и не пазим данни за вас от него. Данните от YouTube API се обновяват или изтриват поне на всеки 30 дни, а клиповете, които вече не са в YouTube, се премахват. Няма вграден плейър на YouTube: клипът се отваря в youtube.com само когато го натиснете. Ако сте влезли с Google, можете по всяко време да оттеглите достъпа на сайта до профила си в Google на ",
            GOOGLE_PERMISSIONS,
            ".",
          ],
        },
      ],
    },
    {
      id: "recipients",
      heading: "Кой получава данни и къде",
      blocks: [
        {
          list: [
            [
              "Clerk, Inc. (САЩ): профили и вход. Clerk няма сървъри в ЕС. Обработва данни от наше име по своето споразумение за обработване на данни; предаването към САЩ се основава на Рамката за поверителност на данните ЕС-САЩ (Clerk е сертифициран) и стандартните договорни клаузи на ЕС. Бисквитки: __session, __client, __client_uat и __cf_bm на Cloudflare.",
            ],
            [
              "Cloudflare, Inc. (САЩ): защита от ботове за услугата за вход, включително проверката Turnstile при регистрация. Предаването се основава на Рамката за поверителност на данните ЕС-САЩ.",
            ],
            [
              "Google (Ирландия и САЩ): обслужва изображенията по-горе и, ако изберете вход с Google, съобщава на Clerk името, имейла и снимката ви. Google отговаря за самия ви профил в Google.",
            ],
            [
              "Vercel Inc. (САЩ): хоства сайта и води статистиката на страниците. Сървърният код на сайта работи в САЩ. Предаването се основава на стандартните договорни клаузи на ЕС и Рамката за поверителност на данните ЕС-САЩ.",
            ],
            [
              "Railway Corporation (САЩ): хоства API, базата данни и търсачката (Meilisearch, която поддържаме сами в Railway). Сървърите са в региона US West на Railway. Предаването се основава на Рамката за поверителност на данните ЕС-САЩ и стандартните договорни клаузи на ЕС.",
            ],
          ],
        },
        { p: ["Не продаваме и не отдаваме данни и не ги споделяме с никого другиго, освен ако законът не го изисква."] },
      ],
    },
    {
      id: "retention",
      heading: "Колко дълго ги пазим",
      blocks: [
        {
          list: [
            ["Данни за профила: докато не изтриете профила си. Изтриването премахва веднага профила, оценките, историята, любимите, етикетите, коментарите, членствата и снимките на екрана, както и профила за вход в Clerk."],
            ["Моментите и етикетите на теми, които сте добавили, остават в сайта без името ви след изтриването на профила, защото други членове са надграждали върху тях. Пишете ни, ако искате и тях да премахнем."],
            ["Сигнали и решения по модерация: колкото е нужно, за да бъдат обработени и да се вижда как са обработени."],
            ["Логове на хостинга: кратките срокове на самите доставчици (от дни до няколко седмици)."],
            ["Данни от YouTube API: най-много 30 дни, преди да бъдат обновени или изтрити."],
          ],
        },
      ],
    },
    {
      id: "rights",
      heading: "Вашите права",
      blocks: [
        {
          p: [
            "Можете да поискате достъп, поправка, изтриване, ограничаване или пренасяне на данните си и да възразите срещу обработване на основание законен интерес (чл. 15 до 21 от GDPR). Влезлите членове могат сами да направят двете най-чести неща от страницата на профила си: Изтегли данните ми и Изтрий профила ми. За всичко друго пишете на ",
            mail,
            ". Можете да подадете жалба и до Комисията за защита на личните данни (бул. Проф. Цветан Лазаров 2, София 1592, kzld@cpdp.bg, ",
            CPDP,
            ") или до органа там, където живеете.",
          ],
        },
      ],
    },
    {
      id: "age",
      heading: "Възраст",
      blocks: [
        {
          p: [
            "Профилите са за хора на 16 или повече години. Ако разберем, че профил е на по-малък човек, го изтриваме.",
          ],
        },
      ],
    },
    {
      id: "changes",
      heading: "Промени",
      blocks: [
        {
          p: [
            "Когато политиката се промени, датата горе също се променя; за важните промени членовете се уведомяват в сайта. Политиката е на български и английски; при разлика важи българският текст. Вижте и ",
            TERMS_LINK_BG,
            ".",
          ],
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// Terms of use - English
// ---------------------------------------------------------------------------

const termsEn: LegalDocument = {
  title: "Terms of use",
  description:
    "The rules for using Comedy Club Community: accounts, what you may post, how reports and moderation work, and how to reach us.",
  sections: [
    {
      id: "who",
      heading: "Who runs the site",
      blocks: [
        {
          p: [
            "Comedy Club Community (comedycommunity.club) is an unofficial, free, non-commercial fan index of Bulgarian podcast episodes on YouTube, run by Demetrios Vlassis, a private individual in Sofia, Bulgaria. Contact: ",
            mail,
            ". It is not affiliated with YouTube or with the channels, hosts or guests listed. Videos, names, channel pictures and trademarks belong to their owners.",
          ],
        },
      ],
    },
    {
      id: "use",
      heading: "Using the site",
      blocks: [
        {
          p: [
            "Anyone may browse the site. By using it you accept these terms and the ",
            PRIVACY_LINK_EN,
            ". This site uses YouTube API Services, and by using it you agree to be bound by the YouTube Terms of Service (",
            YT_TERMS,
            "). The episodes themselves play on YouTube under YouTube's rules.",
          ],
        },
      ],
    },
    {
      id: "accounts",
      heading: "Accounts",
      blocks: [
        {
          list: [
            ["You must be 16 or older to create an account."],
            ["One account per person. Keep your sign-in details to yourself; you are responsible for what is posted from your account."],
            ["Your display name and everything you post (moments, topic labels, comments) are public. Do not use a name that pretends to be someone else."],
            ["You can delete your account at any time on your profile page."],
          ],
        },
      ],
    },
    {
      id: "content",
      heading: "What you may post",
      blocks: [
        {
          p: ["You are responsible for what you post. Do not post anything that:"],
        },
        {
          list: [
            ["is illegal, or insults, threatens, harasses or defames a person, including the hosts and guests;"],
            ["reveals someone's private information (address, phone number, health, private life);"],
            ["is hate speech or incites violence or discrimination;"],
            ["is spam, advertising, or a link to malware or phishing;"],
            ["copies other people's work without permission, or is deliberately false about an episode."],
          ],
        },
        {
          p: [
            "You keep the rights to what you write. You allow us, free of charge and for as long as it is on the site, to show it, store it, make it searchable and adapt its format for the site. Some topic labels were suggested with the help of AI and checked by people; members can vote on them and report wrong ones.",
          ],
        },
      ],
    },
    {
      id: "reports",
      heading: "Reports and moderation",
      blocks: [
        {
          p: [
            "Anyone, with or without an account, can report a moment, a topic label, a comment, an account or an episode with the Report button, or from the Report a problem form at the bottom of the site. A notice about illegal content should say why it is illegal, where it is (the link), who you are and how to reach you, and that you believe in good faith that it is accurate and complete. A person reads every report; nothing is decided automatically. We aim to answer within 7 days.",
          ],
        },
        {
          p: [
            "If content breaks the law or these terms, we may hide or remove it, and for serious or repeated breaches suspend the account. The person concerned is told what was decided, the facts, the ground (illegal content or these terms) and how to contest it: on their profile page, or by email for a suspended account. You can contest any decision, or the handling of your report, by writing to ",
            mail,
            " within six months; a different look is taken and you get a reasoned answer. You may also go to court, or complain to the Bulgarian Communications Regulation Commission, the Digital Services Coordinator for Bulgaria (",
            CRC,
            ").",
          ],
        },
        {
          p: [
            "If we learn of content that suggests a threat to someone's life or safety, we tell the police.",
          ],
        },
      ],
    },
    {
      id: "contact-point",
      heading: "Point of contact",
      blocks: [
        {
          p: [
            "Single point of contact for users and for authorities under the EU Digital Services Act (Art. 11 and 12): ",
            mail,
            ". Languages: Bulgarian and English.",
          ],
        },
      ],
    },
    {
      id: "liability",
      heading: "No guarantee",
      blocks: [
        {
          p: [
            "The site is free and provided as it is. Episode data comes from YouTube and from members and may be incomplete or wrong; ratings and labels are members' opinions. We are not liable for content posted by members until we are told about it and fail to act, and we are not liable for slight negligence. Nothing in these terms limits liability for intent or gross negligence, for harm to life, body or health, or any right you have as a consumer under the law of the country where you live.",
          ],
        },
      ],
    },
    {
      id: "ending",
      heading: "Ending",
      blocks: [
        {
          p: [
            "You can stop using the site and delete your account at any time. We may close the site, or an account that seriously or repeatedly breaks these terms, after a statement of reasons as described above.",
          ],
        },
      ],
    },
    {
      id: "changes",
      heading: "Changes and law",
      blocks: [
        {
          p: [
            "We tell members about changes to these terms on the site at least 30 days before they apply, unless the law requires a faster change. Bulgarian law applies, without taking away the protection of the law of the country where you live as a consumer. These terms exist in Bulgarian and English; if they differ, the Bulgarian text prevails.",
          ],
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// Terms of use - Bulgarian
// ---------------------------------------------------------------------------

const termsBg: LegalDocument = {
  title: "Условия за ползване",
  description:
    "Правилата за ползване на Comedy Club Community: профили, какво може да публикувате, как работят сигналите и модерацията и как да се свържете с нас.",
  sections: [
    {
      id: "who",
      heading: "Кой поддържа сайта",
      blocks: [
        {
          p: [
            "Comedy Club Community (comedycommunity.club) е неофициален, безплатен, нетърговски фен индекс на български подкаст епизоди в YouTube, поддържан от Деметриос Власис (Demetrios Vlassis), физическо лице в София, България. Контакт: ",
            mail,
            ". Сайтът не е свързан с YouTube, нито с изброените канали, водещи или гости. Клиповете, имената, снимките на каналите и търговските марки принадлежат на собствениците им.",
          ],
        },
      ],
    },
    {
      id: "use",
      heading: "Ползване на сайта",
      blocks: [
        {
          p: [
            "Всеки може да разглежда сайта. С ползването му приемате тези условия и ",
            PRIVACY_LINK_BG,
            ". Този сайт използва YouTube API Services и като го използвате, вие се съгласявате да бъдете обвързани от Общите условия на YouTube (",
            YT_TERMS,
            "). Самите епизоди се пускат в YouTube по правилата на YouTube.",
          ],
        },
      ],
    },
    {
      id: "accounts",
      heading: "Профили",
      blocks: [
        {
          list: [
            ["Трябва да сте на 16 или повече години, за да създадете профил."],
            ["Един профил на човек. Пазете данните си за вход; отговаряте за това, което се публикува от профила ви."],
            ["Показваното ви име и всичко, което публикувате (моменти, етикети на теми, коментари), са публични. Не използвайте име, с което се представяте за друг."],
            ["Можете да изтриете профила си по всяко време от страницата на профила."],
          ],
        },
      ],
    },
    {
      id: "content",
      heading: "Какво може да публикувате",
      blocks: [
        { p: ["Отговаряте за това, което публикувате. Не публикувайте нищо, което:"] },
        {
          list: [
            ["е незаконно или обижда, заплашва, тормози или клевети човек, включително водещите и гостите;"],
            ["разкрива лична информация за някого (адрес, телефон, здраве, личен живот);"],
            ["е реч на омразата или подбужда към насилие или дискриминация;"],
            ["е спам, реклама или връзка към зловреден софтуер или измама;"],
            ["копира чужда работа без разрешение или съзнателно невярно описва епизод."],
          ],
        },
        {
          p: [
            "Запазвате правата върху това, което пишете. Позволявате ни безплатно и докато е в сайта да го показваме, съхраняваме, правим търсимо и адаптираме формата му за сайта. Някои етикети на теми са предложени с помощта на изкуствен интелект и проверени от хора; членовете могат да гласуват за тях и да сигнализират за грешни.",
          ],
        },
      ],
    },
    {
      id: "reports",
      heading: "Сигнали и модерация",
      blocks: [
        {
          p: [
            "Всеки, със или без профил, може да подаде сигнал за момент, етикет на тема, коментар, профил или епизод с бутона Сигнал или от формата Сигнал за проблем в долната част на сайта. Уведомлението за незаконно съдържание трябва да казва защо е незаконно, къде се намира (връзката), кой сте и как да се свържем с вас и че добросъвестно смятате, че е точно и пълно. Човек чете всеки сигнал; нищо не се решава автоматично. Стремим се да отговорим до 7 дни.",
          ],
        },
        {
          p: [
            "Ако съдържание нарушава закона или тези условия, можем да го скрием или премахнем, а при сериозни или повтарящи се нарушения да спрем профила. Засегнатият научава какво е решено, фактите, основанието (незаконно съдържание или тези условия) и как да го оспори: на страницата на профила си или по имейл при спрян профил. Можете да оспорите всяко решение или начина, по който е обработен сигналът ви, като пишете на ",
            mail,
            " до шест месеца; случаят се преглежда отново и получавате мотивиран отговор. Можете също да се обърнете към съда или да подадете жалба до Комисията за регулиране на съобщенията, координатор за цифровите услуги за България (",
            CRC,
            ").",
          ],
        },
        {
          p: [
            "Ако разберем за съдържание, което говори за заплаха за живота или безопасността на някого, уведомяваме полицията.",
          ],
        },
      ],
    },
    {
      id: "contact-point",
      heading: "Звено за контакт",
      blocks: [
        {
          p: [
            "Единно звено за контакт за потребители и органи по Акта за цифровите услуги на ЕС (чл. 11 и 12): ",
            mail,
            ". Езици: български и английски.",
          ],
        },
      ],
    },
    {
      id: "liability",
      heading: "Без гаранция",
      blocks: [
        {
          p: [
            "Сайтът е безплатен и се предоставя такъв, какъвто е. Данните за епизодите идват от YouTube и от членовете и може да са непълни или грешни; оценките и етикетите са мнения на членовете. Не отговаряме за съдържание, публикувано от членове, докато не ни бъде съобщено и не предприемем нищо, и не отговаряме при лека небрежност. Нищо в тези условия не ограничава отговорността при умисъл или груба небрежност, при вреди за живота, тялото или здравето, нито правата ви като потребител по закона на държавата, в която живеете.",
          ],
        },
      ],
    },
    {
      id: "ending",
      heading: "Прекратяване",
      blocks: [
        {
          p: [
            "Можете да спрете да ползвате сайта и да изтриете профила си по всяко време. Можем да закрием сайта или профил, който сериозно или многократно нарушава тези условия, след изложение на мотивите, както е описано по-горе.",
          ],
        },
      ],
    },
    {
      id: "changes",
      heading: "Промени и приложимо право",
      blocks: [
        {
          p: [
            "Уведомяваме членовете в сайта за промени в тези условия поне 30 дни преди да влязат в сила, освен ако законът не изисква по-бърза промяна. Прилага се българското право, без да се отнема защитата на закона на държавата, в която живеете като потребител. Условията са на български и английски; при разлика важи българският текст.",
          ],
        },
      ],
    },
  ],
};

export function privacyPolicy(locale: Locale): LegalDocument {
  return locale === "bg" ? privacyBg : privacyEn;
}

export function termsOfUse(locale: Locale): LegalDocument {
  return locale === "bg" ? termsBg : termsEn;
}
