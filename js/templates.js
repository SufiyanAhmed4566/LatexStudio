export const templates = {
  article: {name:'Getting started',detail:'A simple article with equations and a table.',icon:'article',source:String.raw`\documentclass[11pt,a4paper]{article}
\usepackage[margin=25mm]{geometry}
\usepackage{amsmath,amssymb}
\usepackage{booktabs}
\usepackage{hyperref}

\title{A little space for big ideas}
\author{Your name}
\date{\today}

\begin{document}
\maketitle

\begin{abstract}
Every good document begins with an idea. This is your space to
write, explore, and turn that idea into something worth sharing.
\end{abstract}

\section{Make yourself at home}
Welcome to \textbf{TeX Studio}. Write on the left and your finished
pages will appear on the right. Your work is saved in this browser.

You can add \textit{a little emphasis}, organise your thoughts,
and let LaTeX take care of the typesetting.

\section{Beautiful mathematics}
An equation can say a lot in just a little space:
\begin{equation}
  x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
\end{equation}
And sometimes, a simple inline expression like $E = mc^2$ is enough.

\section{Put your ideas in order}
\begin{itemize}
  \item Start with a question that interests you.
  \item Give your ideas a little room to grow.
  \item Download a PDF when you are ready to share.
\end{itemize}

\begin{center}
\begin{tabular}{lcc}
\toprule
Format & Best for & Editable \\
\midrule
PDF & Sharing & No \\
Word & Collaboration & Yes \\
LaTeX & Your next draft & Yes \\
\bottomrule
\end{tabular}
\end{center}

\end{document}`},
  blank:{name:'Blank document',detail:'A clean page. Make it yours.',icon:'file',source:String.raw`\documentclass[11pt,a4paper]{article}
\usepackage[margin=25mm]{geometry}
\usepackage{amsmath,amssymb}

\begin{document}

Hello, world!

\end{document}`},
  report:{name:'Project report',detail:'Chapters, a contents page, and room for research.',icon:'report',source:String.raw`\documentclass[11pt,a4paper]{report}
\usepackage[margin=25mm]{geometry}
\usepackage{amsmath,amssymb}
\usepackage{booktabs}
\usepackage{hyperref}
\title{Project Report}
\author{Your name}
\date{\today}
\begin{document}
\maketitle
\tableofcontents
\chapter{Introduction}
\section{Background}
Describe the context and purpose of your project.
\section{Objectives}
\begin{enumerate}
\item Understand the problem.
\item Analyse the available information.
\item Present useful findings.
\end{enumerate}
\chapter{Methodology}
Explain the steps you followed and why you chose them.
\chapter{Findings}
Present your results here.
\chapter{Conclusion}
Explain what your findings mean and the next steps.
\end{document}`},
  resume:{name:'Simple resume',detail:'A clear, single-page starting point.',icon:'person',source:String.raw`\documentclass[11pt,a4paper]{article}
\usepackage[margin=20mm]{geometry}
\usepackage{hyperref}
\pagestyle{empty}
\begin{document}
\begin{center}
{\LARGE\textbf{Your Name}}\\[6pt]
Bengaluru, India $\cdot$ name@example.com $\cdot$ +91 90000 00000
\end{center}
\section*{Profile}
A curious and motivated professional with strong problem-solving
skills and a passion for building useful things.
\section*{Skills}
Java, Python, SQL, HTML, CSS, JavaScript, React, Git
\section*{Experience}
\textbf{Job title --- Company name} \hfill 2025--Present
\begin{itemize}
\item Describe a specific contribution and its result.
\item Include a measurable achievement where possible.
\end{itemize}
\section*{Projects}
\textbf{Project name}
\begin{itemize}
\item Explain what you built and the tools you used.
\end{itemize}
\section*{Education}
\textbf{Degree --- University name} \hfill 2025
\end{document}`},
  math:{name:'Math notebook',detail:'Fractions, matrices, and aligned equations.',icon:'math',source:String.raw`\documentclass[11pt,a4paper]{article}
\usepackage[margin=25mm]{geometry}
\usepackage{amsmath,amssymb}
\title{Mathematical Notes}
\author{Your name}
\date{}
\begin{document}
\maketitle
\section{The quadratic formula}
For $ax^2+bx+c=0$, where $a\neq 0$:
\[
x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}.
\]
\section{A useful identity}
\begin{align}
(a+b)^2 &= a^2+2ab+b^2 \\
(a-b)^2 &= a^2-2ab+b^2
\end{align}
\section{Matrices}
\[
A=\begin{pmatrix}1 & 2 \\ 3 & 4\end{pmatrix},
\qquad \det(A)=1\cdot4-2\cdot3=-2.
\]
\section{Calculus}
\[
\int_0^1 x^2\,dx=\left[\frac{x^3}{3}\right]_0^1=\frac{1}{3}.
\]
\end{document}`}
};

Object.assign(templates,{
 resume_times:{name:'Classic · Times',detail:'A clean resume using mathptmx and Times fonts.',icon:'person',source:String.raw`\documentclass[11pt,a4paper]{article}
\usepackage[margin=18mm]{geometry}
\usepackage[T1]{fontenc}
\usepackage{mathptmx}
\usepackage{enumitem,titlesec,tabularx}
\usepackage[hidelinks]{hyperref}
\pagestyle{empty}
\setlength{\parindent}{0pt}
\titleformat{\section}{\large\bfseries}{}{0em}{}[\titlerule]
\setlist[itemize]{leftmargin=*,nosep}
\begin{document}
\begin{center}
{\LARGE\textbf{YOUR NAME}}\\[5pt]
Bengaluru, India \enspace $\vert$ \enspace +91 90000 00000\\
\href{mailto:yourname@example.com}{yourname@example.com} \enspace $\vert$ \enspace
\href{https://github.com/yourname}{github.com/yourname}
\end{center}
\section{Professional Summary}
An enthusiastic software developer with a foundation in Java, Python,
SQL and web development. Interested in building reliable, useful software.
\section{Technical Skills}
\begin{tabularx}{\textwidth}{@{}lX@{}}
\textbf{Languages} & Java, Python, JavaScript, SQL \\
\textbf{Web} & HTML, CSS, React \\
\textbf{Tools} & Git, GitHub, MySQL \\
\end{tabularx}
\section{Projects}
\textbf{Project Name} \hfill 2026\\
\textit{Java, Spring Boot, React, MySQL}
\begin{itemize}
\item Explain the problem your project solves and the features you built.
\item Add a measurable result and your individual contribution.
\end{itemize}
\section{Experience}
\textbf{Job Title --- Company Name} \hfill 2025--Present
\begin{itemize}
\item Describe your main responsibility and its outcome.
\item Mention a useful improvement you made.
\end{itemize}
\section{Education}
\textbf{B.Tech in Information Technology} \hfill 2025\\
University Name, City
\section{Certifications}
Course or certification name --- Issuing organisation
\end{document}`},
 resume_icons:{name:'Modern · Icons',detail:'A compact layout with Font Awesome contact icons.',icon:'person',source:String.raw`\documentclass[10pt,a4paper]{article}
\usepackage[margin=17mm]{geometry}
\usepackage[T1]{fontenc}
\usepackage{helvet}
\renewcommand{\familydefault}{\sfdefault}
\usepackage{fontawesome5,xcolor,enumitem,titlesec,tabularx}
\usepackage[hidelinks]{hyperref}
\definecolor{accent}{HTML}{2359A7}
\setlength{\parindent}{0pt}
\setlist[itemize]{leftmargin=*,nosep}
\titleformat{\section}{\large\bfseries\color{accent}}{}{0em}{}[\titlerule]
\pagestyle{empty}
\begin{document}
{\Huge\textbf{Your Name}}\\[5pt]
{\large Java Full Stack Developer}\\[9pt]
\faMapMarker*\ Bengaluru \quad
\faEnvelope\ \href{mailto:name@example.com}{name@example.com}\\[4pt]
\faPhone\ +91 90000 00000 \quad \faGithub\ github.com/yourname
\section{Profile}
Write two or three sentences about your strengths, skills and the role you want.
\section{Skills}
Java, Spring Boot, Python, SQL, HTML, CSS, JavaScript, React, Git
\section{Selected Projects}
\textbf{Project Name} \hfill 2026
\begin{itemize}
\item Describe your application and the technologies used.
\item Explain a technical challenge you solved.
\item Add a result, metric or achievement.
\end{itemize}
\section{Experience}
\textbf{Job Title | Company} \hfill 2025--Present
\begin{itemize}
\item Describe a meaningful contribution.
\item Explain how your work helped a team or customer.
\end{itemize}
\section{Education}
\textbf{B.Tech, Information Technology} \hfill 2025\\
University Name
\end{document}`},
 resume_moderncv:{name:'ModernCV · Banking',detail:'A complete ModernCV document class template.',icon:'person',source:String.raw`\documentclass[11pt,a4paper,sans]{moderncv}
\moderncvstyle{banking}
\moderncvcolor{blue}
\usepackage[scale=0.86]{geometry}
\name{Your}{Name}
\title{Software Developer}
\address{Bengaluru}{Karnataka, India}
\phone[mobile]{+91~90000~00000}
\email{name@example.com}
\homepage{github.com/yourname}
\begin{document}
\makecvtitle
\section{Profile}
\cvitem{}{A motivated developer with strong Java, Python, SQL and web development skills.}
\section{Education}
\cventry{2021--2025}{B.Tech, Information Technology}{University Name}{City}{}{Relevant coursework and achievements.}
\section{Skills}
\cvitem{Languages}{Java, Python, JavaScript, SQL}
\cvitem{Web}{HTML, CSS, React, Spring Boot}
\cvitem{Tools}{Git, GitHub, MySQL}
\section{Experience}
\cventry{2025--Present}{Job Title}{Company Name}{Bengaluru}{}{Describe your responsibilities and achievements.}
\section{Projects}
\cvitem{Project Name}{Describe what you built, the technologies used and a useful result.}
\section{Certifications}
\cvitem{2026}{Course or certification name, issuing organisation.}
\end{document}`},
 resume_xe:{name:'OpenType · XeLaTeX',detail:'Fontspec with bundled TeX Gyre fonts.',icon:'person',source:String.raw`% !TEX program = xelatex
\documentclass[11pt,a4paper]{article}
\usepackage[margin=19mm]{geometry}
\usepackage{fontspec}
\setmainfont{TeX Gyre Termes}
\setsansfont{TeX Gyre Heros}
\usepackage{xcolor,enumitem,titlesec}
\usepackage[hidelinks]{hyperref}
\pagestyle{empty}
\setlength{\parindent}{0pt}
\setlist[itemize]{leftmargin=*,nosep}
\definecolor{accent}{HTML}{1F5B69}
\titleformat{\section}{\sffamily\large\bfseries\color{accent}}{}{0em}{}[\titlerule]
\begin{document}
{\sffamily\Huge\textbf{Your Name}}\\[6pt]
{\sffamily\large Software Developer}\\[7pt]
Bengaluru, India | name@example.com | +91 90000 00000
\section{About Me}
A curious developer who enjoys solving problems and building useful applications.
\section{Technical Skills}
Java, Python, SQL, React, HTML, CSS, JavaScript, Git
\section{Projects}
\textbf{Project Name}
\begin{itemize}
\item Explain the product, your contribution and the result.
\item Mention a technical decision and why it helped.
\end{itemize}
\section{Education}
\textbf{B.Tech — Information Technology} \hfill 2025\\
University Name, City
\section{Experience}
\textbf{Job Title — Company Name} \hfill 2025–Present
\begin{itemize}
\item Describe a clear achievement.
\item Include a useful result or measurable improvement.
\end{itemize}
\end{document}`}
});
// Put resume layouts first in the template chooser.
const ordered={};for(const key of ['resume_times','resume_icons','resume_moderncv','resume_xe','resume','blank','article','report','math'])ordered[key]=templates[key];
for(const key of Object.keys(templates))delete templates[key];Object.assign(templates,ordered);
