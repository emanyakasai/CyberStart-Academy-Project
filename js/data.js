/* =====================================================================
   CyberStart Academy — Course & Quiz Data (js/data.js)
   ---------------------------------------------------------------------
   This file stores:
   1. LESSONS — Metadata for all 8 beginner cybersecurity lessons.
   2. QUIZ_BANK — Multiple-choice questions and explanations for each
      topic quiz.
   ===================================================================== */

window.CYBERSTART_DATA = {
  lessons: [
    {
      id: "intro-cybersecurity",
      number: "01",
      title: "Introduction to Cybersecurity",
      shortTitle: "Intro to Cybersecurity",
      stage: "Stage 1: Foundations",
      level: "Beginner",
      duration: "8 min",
      href: "lessons/intro-cybersecurity.html",
      summary: "Understand what cybersecurity is, why attacks happen, and how defenders protect everyday devices and data."
    },
    {
      id: "cia-triad",
      number: "02",
      title: "The CIA Triad",
      shortTitle: "The CIA Triad",
      stage: "Stage 1: Foundations",
      level: "Beginner",
      duration: "8 min",
      href: "lessons/cia-triad.html",
      summary: "Learn the three core principles of security: Confidentiality, Integrity, and Availability."
    },
    {
      id: "cyber-threats",
      number: "03",
      title: "Types of Cyber Threats",
      shortTitle: "Types of Cyber Threats",
      stage: "Stage 2: Threats & Attacks",
      level: "Beginner",
      duration: "10 min",
      href: "lessons/cyber-threats.html",
      summary: "Explore common threats including malware, phishing, DDoS attacks, data breaches, and insider risks."
    },
    {
      id: "phishing-social-engineering",
      number: "04",
      title: "Phishing and Social Engineering",
      shortTitle: "Phishing & Social Eng.",
      stage: "Stage 2: Threats & Attacks",
      level: "Beginner",
      duration: "10 min",
      href: "lessons/phishing-social-engineering.html",
      summary: "Spot fake emails, scam messages, urgent tricks, and manipulation tactics before you click or reply."
    },
    {
      id: "password-security",
      number: "05",
      title: "Password Security and Authentication",
      shortTitle: "Passwords & 2FA",
      stage: "Stage 3: Defense & Protection",
      level: "Foundational",
      duration: "10 min",
      href: "lessons/password-security.html",
      summary: "Create strong passphrases, use password managers, and enable multi-factor authentication (MFA/2FA)."
    },
    {
      id: "network-security",
      number: "06",
      title: "Network Security",
      shortTitle: "Network Security",
      stage: "Stage 3: Defense & Protection",
      level: "Foundational",
      duration: "12 min",
      href: "lessons/network-security.html",
      summary: "See how IP addresses, routers, firewalls, HTTPS, and VPNs protect data travelling across networks."
    },
    {
      id: "malware-ransomware",
      number: "07",
      title: "Malware and Ransomware",
      shortTitle: "Malware & Ransomware",
      stage: "Stage 3: Defense & Protection",
      level: "Foundational",
      duration: "10 min",
      href: "lessons/malware-ransomware.html",
      summary: "Learn how viruses, Trojans, spyware, and ransomware infect devices—and how updates and backups stop them."
    },
    {
      id: "online-safety",
      number: "08",
      title: "Online Safety and Protection",
      shortTitle: "Online Safety",
      stage: "Stage 4: Everyday Habits",
      level: "Essential",
      duration: "8 min",
      href: "lessons/online-safety.html",
      summary: "Build simple daily habits for safe browsing, privacy settings, software updates, and protecting personal accounts."
    }
  ],

  quizBank: {
    "intro-cybersecurity": {
      title: "Introduction to Cybersecurity Quiz",
      description: "Test your understanding of what cybersecurity is and how defenders work.",
      questions: [
        {
          question: "What is the main goal of cybersecurity?",
          options: [
            "To make internet speeds faster for everyone",
            "To protect computers, networks, accounts, and data from digital attacks",
            "To replace all paper documents with emails",
            "To stop people from using smartphones"
          ],
          answer: 1,
          explanation: "Cybersecurity is about protecting devices, networks, software, and personal or organizational data from theft, damage, or unauthorized access."
        },
        {
          question: "Which type of hacker tests systems legally with permission to fix weaknesses?",
          options: [
            "Ethical hacker (White-hat hacker)",
            "Cybercriminal",
            "Scammer",
            "Botnet operator"
          ],
          answer: 0,
          explanation: "Ethical (white-hat) hackers have written permission to test security so organizations can fix vulnerabilities before criminals find them."
        },
        {
          question: "Why is cybersecurity important for everyday people, not just big companies?",
          options: [
            "Because only big companies use passwords",
            "Because personal bank accounts, emails, and photos are also targeted online",
            "Because home routers cannot connect to the internet safely",
            "Because smartphones never receive updates"
          ],
          answer: 1,
          explanation: "Individuals face everyday risks like account takeovers, identity theft, and scam messages—making basic cybersecurity useful for everyone."
        }
      ]
    },

    "cia-triad": {
      title: "The CIA Triad Quiz",
      description: "Check how well you know Confidentiality, Integrity, and Availability.",
      questions: [
        {
          question: "What does 'Confidentiality' mean in cybersecurity?",
          options: [
            "Keeping data accurate and unchanged",
            "Keeping websites online 24/7",
            "Keeping sensitive information private and accessible only to authorized people",
            "Backing up files to an external drive"
          ],
          answer: 2,
          explanation: "Confidentiality ensures that private data (like passwords, medical records, or messages) is only seen by people who are allowed to view it."
        },
        {
          question: "If someone secretly edits your bank transfer amount from $100 to $1,000, which CIA pillar is violated?",
          options: [
            "Confidentiality",
            "Integrity",
            "Availability",
            "Authentication"
          ],
          answer: 1,
          explanation: "Integrity means data stays accurate, complete, and unaltered. Secretly modifying a number breaks integrity."
        },
        {
          question: "A hospital's appointment website crashes during a DDoS attack so patients cannot book visits. Which pillar is affected most?",
          options: [
            "Availability",
            "Confidentiality",
            "Integrity",
            "Encryption"
          ],
          answer: 0,
          explanation: "Availability ensures systems and information are reachable and working when authorized users need them."
        }
      ]
    },

    "cyber-threats": {
      title: "Types of Cyber Threats Quiz",
      description: "Identify common attacks and security risks in real-world scenarios.",
      questions: [
        {
          question: "What is a DDoS (Distributed Denial of Service) attack?",
          options: [
            "Sending a fake prize email to collect passwords",
            "Flooding a website or server with massive fake traffic to knock it offline",
            "Installing a secure software update",
            "Encrypting files with a password manager"
          ],
          answer: 1,
          explanation: "A DDoS attack overwhelms a server with traffic from many hijacked devices at once so real users cannot access it."
        },
        {
          question: "What is a 'data breach'?",
          options: [
            "When a laptop battery runs out during class",
            "When private or confidential data is accidentally or illegally exposed to outsiders",
            "When you delete old photos to free up space",
            "When Wi-Fi disconnects temporarily"
          ],
          answer: 1,
          explanation: "A data breach occurs when unauthorized people gain access to protected data such as emails, passwords, or payment records."
        },
        {
          question: "Which of the following is an example of an 'insider threat'?",
          options: [
            "A stranger guessing your Wi-Fi password from outside",
            "An employee who misuses their authorized access to steal or leak company files",
            "A thunderstorm cutting power to a building",
            "A browser blocking a dangerous website"
          ],
          answer: 1,
          explanation: "An insider threat comes from someone inside an organization (like a current or former employee) who misuses legitimate access."
        }
      ]
    },

    "phishing-social-engineering": {
      title: "Phishing & Social Engineering Quiz",
      description: "Practice spotting manipulation tactics, fake emails, and scam links.",
      questions: [
        {
          question: "Which of these is the strongest warning sign of a phishing email?",
          options: [
            "It greets you by your real name from an address you recognize",
            "It creates panic ('Act in 1 hour or lose your account!') and links to a look-alike domain",
            "It arrives during normal working hours",
            "It has a simple plain-text layout"
          ],
          answer: 1,
          explanation: "Scammers rely on urgency and fear so you click without checking the real sender address or website URL."
        },
        {
          question: "What is 'smishing'?",
          options: [
            "Phishing attacks delivered through SMS / text messages",
            "Creating very short passwords",
            "Sharing photos on social media",
            "Updating your phone's operating system"
          ],
          answer: 0,
          explanation: "Smishing combines 'SMS' and 'phishing'—fake text messages claiming to be banks, delivery companies, or government agencies."
        },
        {
          question: "You receive an unexpected call from someone claiming to be your bank asking for a 6-digit OTP code just sent to your phone. What should you do?",
          options: [
            "Read the code immediately so they can protect your account",
            "Send the code by text instead of reading it aloud",
            "Hang up and call your bank using the official number on their card or website",
            "Forward the code to a friend for advice"
          ],
          answer: 2,
          explanation: "Real banks never ask you to share one-time password (OTP) codes over the phone. Always hang up and contact the official number independently."
        }
      ]
    },

    "password-security": {
      title: "Password Security & Authentication Quiz",
      description: "Test your knowledge of passphrases, password managers, and MFA/2FA.",
      questions: [
        {
          question: "Which password is the strongest?",
          options: [
            "Password123!",
            "john1999",
            "Blue!River-Mango-74#Desk",
            "qwertyuiop"
          ],
          answer: 2,
          explanation: "Long, unpredictable passphrases combining random words, numbers, and symbols are far harder to crack than short words or keyboard patterns."
        },
        {
          question: "Why should you avoid reusing the same password on multiple websites?",
          options: [
            "Because websites charge extra for reused passwords",
            "Because if one site is breached, attackers can use that password to break into all your other accounts",
            "Because browsers cannot save repeated passwords",
            "Because reusing passwords slows down Wi-Fi"
          ],
          answer: 1,
          explanation: "This attack is called credential stuffing. Unique passwords limit the damage if one website suffers a data breach."
        },
        {
          question: "What does Two-Factor Authentication (2FA / MFA) add to your account?",
          options: [
            "A second backup email address for newsletters",
            "A second proof of identity (like an authenticator app code) in addition to your password",
            "Two different usernames for the same login",
            "Automatic password sharing with friends"
          ],
          answer: 1,
          explanation: "Even if someone steals your password, 2FA blocks them because they do not have your second verification factor."
        }
      ]
    },

    "network-security": {
      title: "Network Security Quiz",
      description: "Check what you know about HTTPS, firewalls, VPNs, and public Wi-Fi.",
      questions: [
        {
          question: "What does the 'S' in HTTPS stand for?",
          options: [
            "Simple",
            "Secure (encrypted connection)",
            "Speed",
            "Serverless"
          ],
          answer: 1,
          explanation: "HTTPS encrypts data travelling between your browser and a website, helping protect passwords and private messages from eavesdropping."
        },
        {
          question: "What is the main job of a firewall?",
          options: [
            "To cool down your laptop processor",
            "To filter incoming and outgoing network traffic based on security rules",
            "To permanently delete old emails",
            "To boost your mobile data balance"
          ],
          answer: 1,
          explanation: "Think of a firewall like a security guard at a gate: it allows trusted network traffic and blocks suspicious or unauthorized connections."
        },
        {
          question: "Which action is safest when using free public Wi-Fi at a café or airport?",
          options: [
            "Disable your firewall so websites load faster",
            "Connect to any unlocked network with no password",
            "Avoid sensitive banking logins, confirm the exact network name, and use HTTPS (or a trusted VPN)",
            "Share your files openly with everyone on the network"
          ],
          answer: 2,
          explanation: "Public Wi-Fi networks can be monitored or spoofed. Always verify the network name, stick to HTTPS sites, and save sensitive tasks for trusted connections or a VPN."
        }
      ]
    },

    "malware-ransomware": {
      title: "Malware & Ransomware Quiz",
      description: "Learn to distinguish malware types and stop ransomware attacks.",
      questions: [
        {
          question: "What does ransomware do to a victim's computer?",
          options: [
            "Speeds up old hard drives",
            "Locks or encrypts files and demands payment to restore access",
            "Checks emails for spelling mistakes",
            "Automatically creates cloud backups"
          ],
          answer: 1,
          explanation: "Ransomware encrypts your important files so you cannot open them and displays a ransom demand. Offline backups are one of the best defenses."
        },
        {
          question: "Why is a 'Trojan horse' malware called by that name?",
          options: [
            "Because it only infects horses",
            "Because it disguises itself as a helpful or harmless program to trick you into opening it",
            "Because it deletes itself in one second",
            "Because it only works offline"
          ],
          answer: 1,
          explanation: "Just like the ancient myth, a Trojan hides harmful code inside something that looks safe, such as a fake free game or cracked software download."
        },
        {
          question: "What is the BEST way to recover your files after a ransomware attack without paying criminals?",
          options: [
            "Pay the ransom twice to be polite",
            "Restore your files from clean, offline or backed-up copies",
            "Turn off the monitor for 10 minutes",
            "Download a random 'free decryptor' from a pop-up ad"
          ],
          answer: 1,
          explanation: "Regular backups (especially copies stored offline or in a separate cloud account) allow you to wipe the infected device and safely recover your data."
        }
      ]
    },

    "online-safety": {
      title: "Online Safety & Protection Quiz",
      description: "Verify your everyday habits for staying safe on phones and laptops.",
      questions: [
        {
          question: "Why is installing software and operating system updates quickly so important?",
          options: [
            "Updates mainly change your wallpaper",
            "Updates often patch known security bugs that attackers try to exploit",
            "Updates remove your antivirus permanently",
            "Updates let strangers fix your computer"
          ],
          answer: 1,
          explanation: "Developers release updates to close security holes. Waiting weeks to update leaves your device open to attacks that already have fixes."
        },
        {
          question: "What should you avoid posting publicly on social media?",
          options: [
            "Photos of a sunset from a past vacation",
            "Your home address, ID card photos, or live travel dates revealing an empty house",
            "A link to a helpful free learning website",
            "General study notes"
          ],
          answer: 1,
          explanation: "Oversharing personal details helps scammers guess security questions, commit identity theft, or target you with convincing phishing attacks."
        },
        {
          question: "If you accidentally clicked a suspicious link and entered your password on a fake website, what should you do FIRST?",
          options: [
            "Ignore it and hope nothing happens",
            "Immediately change that password on the real website and enable 2FA",
            "Share the link with friends to ask if it looks funny",
            "Uninstall your web browser without changing passwords"
          ],
          answer: 1,
          explanation: "Fast action protects your account: change the password immediately (and anywhere else you reused it), turn on 2FA, and check recent login activity."
        }
      ]
    }
  }
};
