import type { Chapter, TeamMember } from "@/types";

/* ════════════════════════════════════════════════════════════════════
   FILL THIS FILE IN.  It is the only place your people and contact
   details live. Nothing here is made up: every blank is really blank.

   Leave something as "" (or null) and the site shows a tidy
   "to be announced" in its place. Type it in, save, and it appears.
   ════════════════════════════════════════════════════════════════════ */

export const chapter: Chapter = {
  college: "", //            your college's name
  email: "", //              the chapter's email address
  room: "", //               where people can find you on campus
  socials: {
    linkedin: "", //         full links, starting with https://
    instagram: "",
    github: "",
    youtube: "",
  },
  members: null, //          a number, shown on the home page once you set it
  projects: null, //         a number, shown on the home page once you set it
};

/**
 * One card per role on the Team page, shown in this order. Add, remove or rename roles freely.
 * Every role must be different: it is how a card (and its uploaded photo) is found.
 *   photo   either press "Upload photo" on the card while running `npm run dev`,
 *           or put the picture in  public/team/  and write "/team/the-file.jpg"
 *   skills  a short list, for example ["Python", "Figma"]
 *   email   the college email, shown as a mail button
 */
export const team: TeamMember[] = [
  {
    role: "Chair",
    division: "Core ExCom",
    name: "Mohammed Ali Khan",
    photo: "",
    bio: "",
    skills: [],
    github: "https://github.com/Alikhan207",
    linkedin: "https://www.linkedin.com/in/alikhan207/",
    email: "mohammed2.aids24@cmrit.ac.in",
  },
  {
    role: "Vice Chair",
    division: "Core ExCom",
    name: "Tanvi Rajesh Kaladagi",
    photo: "",
    bio: "",
    skills: [],
    github: "https://github.com/tanvik21",
    linkedin: "https://www.linkedin.com/in/tanvi-rajesh-kaladagi-ab14b9332/",
    email: "tanvi.aids24@cmrit.ac.in",
  },
  {
    role: "Joint Vice Chair",
    division: "Core ExCom",
    name: "Mohammed Nahyan Khan",
    photo: "",
    bio: "",
    skills: [],
    github: "https://github.com/NahyanKhan",
    linkedin: "https://www.linkedin.com/in/mohammed-nahyan-khan-26050930b",
    email: "Mohammed1.aids24@cmrit.ac.in",
  },
  {
    role: "Sponsorship Head",
    division: "Core ExCom",
    name: "M Darshan Kumar",
    photo: "",
    bio: "",
    skills: [],
    github: "https://github.com/DarshanKumarM8",
    linkedin: "https://www.linkedin.com/in/darshan-kumar-0a2838322",
    email: "mdarshan.aids24@cmrit.ac.in",
  },
  {
    role: "Membership Head",
    division: "Core ExCom",
    name: "Hitesh S",
    photo: "",
    bio: "",
    skills: [],
    github: "https://github.com/SimplyHitesh",
    linkedin: "https://www.linkedin.com/in/hitesh-s-0ab6a7341/",
    email: "hitesh.aids24@cmrit.ac.in",
  },
  {
    role: "Webmaster",
    division: "AI & Tech",
    name: "Anirudh P",
    photo: "",
    bio: "",
    skills: [],
    github: "https://github.com/Tensenuziiii",
    linkedin: "https://www.linkedin.com/feed/foryou/", // this is the LinkedIn feed, not a profile: swap in the /in/... link
    email: "anirudh.aids24@cmrit.ac.in",
  },
  {
    role: "Joint Webmaster",
    division: "AI & Tech",
    name: "Yuktha Prakash",
    photo: "",
    bio: "",
    skills: [],
    github: "https://github.com/yukthaprakash",
    linkedin: "https://www.linkedin.com/in/yuktha-p-481767393/",
    email: "yuktha.cse25@cmrit.ac.in",
  },
  {
    role: "Secretary",
    division: "Core ExCom",
    name: "Mohammed Yasar Shareef",
    photo: "",
    bio: "",
    skills: [],
    github: "https://github.com/MrGreen1436",
    linkedin: "https://www.linkedin.com/in/yasar-shareef-40a047342",
    email: "mohammedyasar.aids24@cmrit.ac.in",
  },
  {
    role: "Joint Secretary",
    division: "Core ExCom",
    name: "Anany Bhargava",
    photo: "",
    bio: "",
    skills: [],
    github: "https://share.google/A6TgK7Wunf4yzqwyt",
    linkedin: "",
    email: "anany.aids25@cmrit.ac.in",
  },
  {
    role: "Treasurer",
    division: "Core ExCom",
    name: "Shivani Sundareswaran",
    photo: "",
    bio: "",
    skills: [],
    github: "https://github.com/shivanicseds-24",
    linkedin: "https://www.linkedin.com/in/shivani-sundareswaran-785a0941b/",
    email: "shivani.cseds24@cmrit.ac.in",
  },
  {
    role: "PR Head (Marketing)",
    division: "Events & PR",
    name: "Kanikicharla Lakshmi Vaishnavi",
    photo: "",
    bio: "",
    skills: [],
    github: "https://github.com/Vaishnavi-08108",
    linkedin: "https://www.linkedin.com/in/lakshmi-vaishnavi-kanikicharla-v08a108",
    email: "kanikicharla.cseds25@cmrit.ac.in",
  },
  {
    role: "PR Head (Media)",
    division: "Events & PR",
    name: "Mohammed Sohail",
    photo: "",
    bio: "",
    skills: [],
    github: "https://github.com/Mohammed-Sohail-1151",
    linkedin: "https://www.linkedin.com/in/mohammed-sohail-392b48334",
    email: "mdmuqtadeer.aids24@cmrit.ac.in",
  },
];
