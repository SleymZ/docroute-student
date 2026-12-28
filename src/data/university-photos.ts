// Photos of the universities with a verified route, in the window of the
// university page and in the lists (owner request 2026-12-06: "pictures of
// the universities"). All from Wikimedia Commons under free licences (CC0,
// CC BY, CC BY-SA); the university page credits the author and licence and
// links to the file page, as the licences require. Served by Wikimedia (960 px thumbnails), not copied.
// Checked 2026-12-06; the Dutch, German and Austrian ones 2026-12-23.

export type UniversityPhoto = {
  src: string;
  author: string;
  license: string;
  licenseUrl: string;
  page: string;
};

const thumb = (path: string, file: string) =>
  `https://upload.wikimedia.org/wikipedia/commons/thumb/${path}/${file}/960px-${file}`;

export const universityPhotos: Record<string, UniversityPhoto> = {
  // University of Žilina
  b8b5a2e3a15148e5b4a1: {
    src: thumb("d/d5", "%C5%BDilinsk%C3%A1_univerzita_-_Rektor%C3%A1t_-_Ve%C4%BEk%C3%BD_Diel.jpg"),
    author: "Midnight Runner",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    page: "https://commons.wikimedia.org/wiki/File:%C5%BDilinsk%C3%A1_univerzita_-_Rektor%C3%A1t_-_Ve%C4%BEk%C3%BD_Diel.jpg",
  },
  // Charles University
  "82010c9cd5813db075bc": {
    src: thumb(
      "0/00",
      "Rektorat_Univerzity_Karlovy_a_areal_historickeho_Karolina_v_Praze_%28UK0007%29.jpg",
    ),
    author: "Univerzita Karlova",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    page: "https://commons.wikimedia.org/wiki/File:Rektorat_Univerzity_Karlovy_a_areal_historickeho_Karolina_v_Praze_(UK0007).jpg",
  },
  // Czech Technical University in Prague
  "24f0a35fafd60166dbae": {
    src: thumb("7/72", "Rectorate_CTU_in_Prague.jpg"),
    author: "CVUT",
    license: "CC BY 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by/3.0",
    page: "https://commons.wikimedia.org/wiki/File:Rectorate_CTU_in_Prague.jpg",
  },
  // Brno University of Technology
  "4b1db26791c5d27c91ac": {
    src: thumb("e/e2", "Rektorat1.jpg"),
    author: "Jan Symon",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    page: "https://commons.wikimedia.org/wiki/File:Rektorat1.jpg",
  },
  // Slovak University of Technology in Bratislava
  "15a8dcb69537dff74395": {
    src: thumb("0/0f", "STU-Building.JPG"),
    author: "Eston",
    license: "CC0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    page: "https://commons.wikimedia.org/wiki/File:STU-Building.JPG",
  },
  // Masaryk University
  "1def63b3ac858b190c04": {
    src: thumb("a/a5", "Brno%2C_kampus_MU.JPG"),
    author: "Michal Klajban",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    page: "https://commons.wikimedia.org/wiki/File:Brno,_kampus_MU.JPG",
  },
  // Comenius University Bratislava
  "79e938c73e40ae20dfe7": {
    src: thumb("0/0a", "Univerzita_Komensk%C3%A9ho.jpg"),
    author: "Univerzita Komenského v Bratislave",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    page: "https://commons.wikimedia.org/wiki/File:Univerzita_Komensk%C3%A9ho.jpg",
  },
  // Palacký University Olomouc
  c1127a53d31998aee60b: {
    src: thumb("7/79", "Konvikt_olomouc_1.jpg"),
    author: "Kristián Nosál",
    license: "CC BY 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by/3.0",
    page: "https://commons.wikimedia.org/wiki/File:Konvikt_olomouc_1.jpg",
  },
  // University of West Bohemia
  "9c2e0cfbb37290fedac1": {
    src: thumb("3/3e", "Kampus_Z%C4%8CU.jpg"),
    author: "ZČU Vnější vztahy",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    page: "https://commons.wikimedia.org/wiki/File:Kampus_Z%C4%8CU.jpg",
  },
  // Prague University of Economics and Business
  aa8f2e91b2d0d7cc779d: {
    src: thumb("f/f9", "Old_Building_i_-_University_of_Economics%2C_Prague.jpg"),
    author: "Vysoka skola ekonomicka v praze",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    page: "https://commons.wikimedia.org/wiki/File:Old_Building_i_-_University_of_Economics,_Prague.jpg",
  },
  // Tomas Bata University in Zlín
  c1b0b2b9bcdabffe5c22: {
    src: thumb("b/bd", "Budova_Univerzitn%C3%ADho_centra_%28s%C3%ADdlo_rektor%C3%A1tu_a_univerzitn%C3%AD_knihovny%29.jpg"),
    author: "Jan Salač",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    page: "https://commons.wikimedia.org/wiki/File:Budova_Univerzitn%C3%ADho_centra_(s%C3%ADdlo_rektor%C3%A1tu_a_univerzitn%C3%AD_knihovny).jpg",
  },
  // Pavol Jozef Šafárik University in Košice
  a164a13a9b47c46b5b67: {
    src: thumb("8/87", "Priecelie_rektorat_UPJS.jpg"),
    author: "Jozefgajdos",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    page: "https://commons.wikimedia.org/wiki/File:Priecelie_rektorat_UPJS.jpg",
  },
  // Czech University of Life Sciences Prague
  "9dfc6d761c3593418be7": {
    src: thumb("f/fc", "University_of_Life_Sciences%2C_Prague.jpg"),
    author: "Packa",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    page: "https://commons.wikimedia.org/wiki/File:University_of_Life_Sciences,_Prague.jpg",
  },
  // University of Pardubice
  "2bfd32a30f1f5791a827": {
    src: thumb("8/8d", "Univerzita_Pardubice_%E2%80%93_budova_na_na._%C4%8Ds._Legii.JPG"),
    author: "Nadkachna",
    license: "CC BY 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by/3.0",
    page: "https://commons.wikimedia.org/wiki/File:Univerzita_Pardubice_%E2%80%93_budova_na_na._%C4%8Ds._Legii.JPG",
  },
  // Delft University of Technology
  ade54660d668745b8ff8: {
    src: thumb("e/e6", "TU_Delft_Universiteitsbibliotheek.jpg"),
    author: "Choinowski",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    page: "https://commons.wikimedia.org/wiki/File:TU_Delft_Universiteitsbibliotheek.jpg",
  },
  // Erasmus University Rotterdam
  bcc48f0aa2d1570274b2: {
    src: thumb("0/0d", "ErasmusUniv2.JPG"),
    author: "Vysotsky",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    page: "https://commons.wikimedia.org/wiki/File:ErasmusUniv2.JPG",
  },
  // University of Groningen
  "9d05dffc0fa9db8f8009": {
    src: thumb("8/86", "20090529_Academiegebouw_Groningen_NL.jpg"),
    author: "Wutsje",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    page: "https://commons.wikimedia.org/wiki/File:20090529_Academiegebouw_Groningen_NL.jpg",
  },
  // University of Twente
  a7d79de5b8c5343469ef: {
    src: thumb("4/44", "University_of_Twente.jpg"),
    author: "Jessicajoins",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    page: "https://commons.wikimedia.org/wiki/File:University_of_Twente.jpg",
  },
  // Vrije Universiteit Amsterdam
  "71e0f69f3ee17cac6196": {
    src: thumb("d/d6", "De_Boelelaan_en_VU.jpg"),
    author: "MrAronymous",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    page: "https://commons.wikimedia.org/wiki/File:De_Boelelaan_en_VU.jpg",
  },
  // WU Vienna
  "7b57cee5aedcca1bb376": {
    src: thumb("5/58", "Campus_WU_LC_D1_TC_DSC_1440w.jpg"),
    author: "P e z i",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    page: "https://commons.wikimedia.org/wiki/File:Campus_WU_LC_D1_TC_DSC_1440w.jpg",
  },
  // Saarland University
  "1950f4e7cb5488edd9a0": {
    src: thumb("c/cf", "20200414Universit%C3%A4t_des_Saarlandes_08.jpg"),
    author: "Flocci Nivis",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0",
    page: "https://commons.wikimedia.org/wiki/File:20200414Universit%C3%A4t_des_Saarlandes_08.jpg",
  },
  // Constructor University
  "1d050eaf6a5faeb98936": {
    src: thumb("f/f9", "Campus%2C_Jacobs_University_Bremen%2C_2006.jpg"),
    author: "IUB",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    page: "https://commons.wikimedia.org/wiki/File:Campus,_Jacobs_University_Bremen,_2006.jpg",
  },
  // Frankfurt School of Finance & Management
  dc52281b3f84c35e587a: {
    src: thumb("5/51", "Frankfurt_School_of_Finance_%26_Management.jpg"),
    author: "NomadElephant",
    license: "CC0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    page: "https://commons.wikimedia.org/wiki/File:Frankfurt_School_of_Finance_%26_Management.jpg",
  },
};
