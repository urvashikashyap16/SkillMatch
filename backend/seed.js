// Run with: npm run seed
// Loads the question bank, the job fair booths, one admin and one demo student.
// Safe to run again - it only clears questions, booths and the demo accounts it creates.

require("dotenv").config();
const dns = require("dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]); // some networks block MongoDB Atlas DNS lookups
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const Question = require("./models/Question");
const Booth = require("./models/Booth");
const Problem = require("./models/Problem");
const User = require("./models/User");

const q = (topic, difficulty, text, idealAnswer, companyTag = "") => ({ topic, difficulty, text, idealAnswer, companyTag });

const questions = [
  // ---------- Data Structures ----------
  q("Data Structures", "Easy", "What is the time complexity of binary search, and what must be true about the data?",
    "O(log n). The array must be sorted. Each step compares with the middle element and throws away half of the remaining range.", "TCS"),
  q("Data Structures", "Easy", "Explain the difference between a stack and a queue.",
    "A stack is last-in-first-out (push and pop at one end). A queue is first-in-first-out (add at the rear, remove from the front). Stacks suit undo and recursion; queues suit scheduling and BFS."),
  q("Data Structures", "Medium", "How does a hash map handle two keys that land in the same bucket?",
    "That is a collision. Chaining keeps a small list in each bucket. Open addressing probes for the next free slot. A good hash function and a sensible load factor keep lookups close to O(1).", "Wipro"),
  q("Data Structures", "Medium", "Why is a heap a good fit for a priority queue?",
    "A binary heap keeps the highest (or lowest) priority item at the root, so peek is O(1). Insert and remove are O(log n) because the item only moves up or down one path of the tree.", "Cognizant"),
  q("Data Structures", "Medium", "When would you choose a linked list over an array?",
    "When you insert or delete in the middle often and do not need random access. A linked list gives O(1) insert once you hold the node, but O(n) lookup by index and worse cache behaviour than an array."),
  q("Data Structures", "Hard", "Explain how you would detect a cycle in a linked list.",
    "Use Floyd's two-pointer method. Move a slow pointer one step and a fast pointer two steps. If they ever meet there is a cycle; if the fast pointer reaches null there is none. It runs in O(n) time and O(1) space.", "TCS"),

  // ---------- DBMS ----------
  q("DBMS", "Easy", "What is normalization and why do we do it?",
    "Normalization organises tables to remove duplicate data and update problems. It splits data into related tables (1NF, 2NF, 3NF) so each fact is stored once.", "TCS"),
  q("DBMS", "Medium", "Explain the ACID properties of a transaction.",
    "Atomicity: all of it happens or none of it. Consistency: the database moves from one valid state to another. Isolation: concurrent transactions do not see each other's half-done work. Durability: once committed, it survives a crash.", "Accenture"),
  q("DBMS", "Medium", "What is the difference between an INNER JOIN and a LEFT JOIN?",
    "INNER JOIN returns only rows that match in both tables. LEFT JOIN returns every row from the left table and fills the right side with NULL where there is no match."),
  q("DBMS", "Medium", "What is an index and what does it cost?",
    "An index (often a B-tree) lets the database find rows without scanning the whole table, so reads get faster. The cost is extra storage and slower inserts, updates and deletes because the index must be updated too."),
  q("DBMS", "Hard", "What is the difference between a clustered and a non-clustered index?",
    "A clustered index decides the physical order of rows, so a table can have only one. A non-clustered index is a separate structure that points to the rows, so a table can have many."),
  q("DBMS", "Hard", "What problems can happen when transactions run at the same time?",
    "Dirty reads (reading uncommitted data), non-repeatable reads (a value changes between two reads), and phantom reads (new rows appear). Isolation levels such as Read Committed and Serializable trade speed for safety.", "Accenture"),

  // ---------- Operating Systems ----------
  q("Operating Systems", "Easy", "What is the difference between a process and a thread?",
    "A process is a running program with its own memory space. Threads live inside a process and share its memory, so they are lighter to create and switch, but need care to avoid data races.", "Infosys"),
  q("Operating Systems", "Medium", "What is a deadlock, and how can it be avoided?",
    "A deadlock is when processes wait on each other forever. It needs mutual exclusion, hold and wait, no pre-emption and circular wait. Break any one of these, for example by always locking resources in the same order.", "Infosys"),
  q("Operating Systems", "Medium", "Explain paging and why the OS uses it.",
    "Memory is split into fixed-size pages and frames. A page table maps a process's virtual pages to physical frames. This avoids external fragmentation and lets a process use memory that is not contiguous."),
  q("Operating Systems", "Medium", "What is the difference between a semaphore and a mutex?",
    "A mutex is a lock owned by one thread at a time. A semaphore is a counter that lets up to N threads in, and can be signalled by a different thread than the one that waited."),
  q("Operating Systems", "Medium", "Compare Round Robin with First-Come-First-Served scheduling.",
    "FCFS runs jobs in arrival order, so one long job can block everyone. Round Robin gives each process a fixed time slice in turn, which gives better response time but adds context-switch overhead.", "Cognizant"),
  q("Operating Systems", "Hard", "What is thrashing and how do you stop it?",
    "Thrashing is when the system spends more time swapping pages in and out than doing real work, because too many processes compete for too little memory. Fix it by reducing multiprogramming, using the working-set model, or adding memory."),

  // ---------- Computer Networks ----------
  q("Computer Networks", "Easy", "Explain TCP vs UDP.",
    "TCP is connection-based and reliable: it orders packets, retransmits losses and controls congestion. UDP is connectionless and fast with no guarantees. Use TCP for web and email, UDP for streaming, DNS and games.", "Infosys"),
  q("Computer Networks", "Medium", "Describe what happens when you type a URL in a browser and press Enter.",
    "The browser checks its cache, asks DNS for the IP address, opens a TCP connection (with TLS for HTTPS), sends an HTTP request, receives the response, then parses and renders the HTML, CSS and JavaScript.", "Cognizant"),
  q("Computer Networks", "Medium", "What is the OSI model? Name its layers.",
    "A seven-layer reference model for networking: Physical, Data Link, Network, Transport, Session, Presentation, Application. Each layer talks to the same layer on the other machine and serves the layer above it."),
  q("Computer Networks", "Medium", "What does DNS do?",
    "DNS turns human-friendly names such as example.com into IP addresses. Resolvers ask root, top-level-domain and authoritative servers, and cache the answer for a time set by the TTL."),
  q("Computer Networks", "Medium", "How does the TCP three-way handshake work?",
    "The client sends SYN, the server replies SYN-ACK, and the client answers ACK. After this both sides agree on starting sequence numbers and the connection is open."),
  q("Computer Networks", "Hard", "What is the difference between a router and a switch?",
    "A switch works at the data link layer and forwards frames inside one network using MAC addresses. A router works at the network layer and forwards packets between different networks using IP addresses."),

  // ---------- OOP ----------
  q("OOP", "Easy", "What are the four pillars of object-oriented programming?",
    "Encapsulation (bundle data with the methods that use it and hide details), abstraction (show only what matters), inheritance (reuse behaviour from a parent class) and polymorphism (one interface, many forms).", "TCS"),
  q("OOP", "Easy", "Explain method overloading and method overriding.",
    "Overloading: the same method name with different parameters in one class, decided at compile time. Overriding: a subclass gives its own version of a parent method, decided at run time.", "Accenture"),
  q("OOP", "Medium", "What is the difference between an abstract class and an interface?",
    "An abstract class can hold state and partial implementation and is for closely related classes. An interface describes a contract that many unrelated classes can promise to follow."),
  q("OOP", "Medium", "Explain the SOLID principles in one line each.",
    "Single responsibility, Open for extension but closed for change, Liskov substitution (subclasses must work wherever the parent does), Interface segregation (small focused interfaces), Dependency inversion (depend on abstractions)."),
  q("OOP", "Medium", "What is composition and why do people say 'prefer composition over inheritance'?",
    "Composition builds a class by holding other objects (has-a) instead of extending them (is-a). It is more flexible, avoids deep fragile hierarchies and lets behaviour be swapped at run time.", "TCS"),
  q("OOP", "Hard", "What is a singleton and what are its drawbacks?",
    "A class that allows only one instance with a global access point. Drawbacks: hidden global state, harder testing, and tight coupling. Dependency injection is usually a cleaner choice."),

  // ---------- Algorithms ----------
  q("Algorithms", "Easy", "Compare linear search and binary search.",
    "Linear search checks items one by one: O(n), works on any list. Binary search repeatedly halves a sorted list: O(log n), but the data must be sorted first.", "TCS"),
  q("Algorithms", "Medium", "What is the time complexity of merge sort, and why?",
    "O(n log n) in every case. The list is split in half about log n times, and each level of splitting needs O(n) work to merge. It needs O(n) extra space.", "Cognizant"),
  q("Algorithms", "Medium", "What is recursion, and why does every recursive function need a base case?",
    "Recursion is a function calling itself on a smaller version of the problem. The base case is the simplest input that returns directly. Without it the calls never stop and the program crashes with a stack overflow."),
  q("Algorithms", "Medium", "What is the difference between BFS and DFS?",
    "BFS explores level by level using a queue, so it finds the shortest path in an unweighted graph. DFS goes as deep as it can using a stack or recursion, and suits tasks like cycle detection and topological sort."),
  q("Algorithms", "Hard", "What is dynamic programming? Give an example.",
    "Dynamic programming solves a problem by breaking it into overlapping subproblems and storing each answer so it is computed once. Example: Fibonacci with memoization turns O(2^n) into O(n).", "Cognizant"),

  // ---------- Web Development ----------
  q("Web Development", "Easy", "What is the difference between GET and POST?",
    "GET asks for data and puts parameters in the URL; it is safe to repeat and can be cached. POST sends data in the body to create or change something and is not safe to repeat blindly.", "Wipro"),
  q("Web Development", "Medium", "What does 'REST' mean for an API?",
    "REST is a style where URLs name resources, HTTP verbs (GET, POST, PUT, DELETE) say what to do, each request carries everything the server needs (stateless), and responses use standard status codes."),
  q("Web Development", "Medium", "Explain how JWT authentication works.",
    "After login the server signs a token holding the user's id and role. The client sends it with each request; the server checks the signature, so no session needs to be stored. Tokens should expire and travel over HTTPS.", "Wipro"),
  q("Web Development", "Medium", "What is the virtual DOM in React?",
    "React keeps a lightweight copy of the UI in memory. When state changes it builds a new copy, compares it with the old one, and updates only the real DOM nodes that changed, which keeps updates fast.", "Accenture"),
  q("Web Development", "Medium", "What is CORS and why does the browser enforce it?",
    "Cross-Origin Resource Sharing is a browser rule that stops a page from one origin reading responses from another origin unless that server allows it with headers. It protects users from malicious sites reading their data."),
  q("Web Development", "Hard", "What is the difference between SQL and NoSQL databases, and when would you pick MongoDB?",
    "SQL databases use fixed tables and relations with strong consistency. NoSQL stores such as MongoDB keep flexible JSON-like documents and scale out easily. Pick MongoDB when the data shape changes often or is document-shaped."),
];

const problems = [
  {
    title: "Two Sum", topic: "Data Structures", difficulty: "Easy", companyTag: "TCS", functionName: "twoSum",
    statement: "Given an array of numbers and a target, return the positions of the two numbers that add up to the target, smaller position first. There is exactly one answer.",
    starterCode: "function twoSum(nums, target) {\n  // return [i, j]\n}\n",
    hint: "A hash map from number to position lets you check each number in one pass.",
    solution: "function twoSum(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need), i];\n    seen.set(nums[i], i);\n  }\n}\n",
    tests: [
      { args: [[2, 7, 11, 15], 9], expected: [0, 1] },
      { args: [[3, 2, 4], 6], expected: [1, 2] },
      { args: [[3, 3], 6], expected: [0, 1] },
      { args: [[1, 5, 9, 14], 23], expected: [2, 3] },
    ],
  },
  {
    title: "Reverse a String", topic: "Data Structures", difficulty: "Easy", functionName: "reverseString",
    statement: "Return the string written backwards. Do not use the built-in reverse() method.",
    starterCode: "function reverseString(s) {\n  // return the reversed string\n}\n",
    hint: "Walk from the last character to the first and build a new string.",
    solution: "function reverseString(s) {\n  let out = \"\";\n  for (let i = s.length - 1; i >= 0; i--) out += s[i];\n  return out;\n}\n",
    tests: [
      { args: ["hello"], expected: "olleh" },
      { args: ["a"], expected: "a" },
      { args: [""], expected: "" },
      { args: ["SkillMatch"], expected: "hctaMllikS" },
    ],
  },
  {
    title: "Valid Brackets", topic: "Data Structures", difficulty: "Medium", companyTag: "Wipro", functionName: "isValid",
    statement: "A string contains only ( ) [ ] { }. Return true if every bracket is closed by the same kind of bracket in the right order, otherwise false.",
    starterCode: "function isValid(s) {\n  // return true or false\n}\n",
    hint: "Push opening brackets on a stack. On a closing bracket, the top of the stack must be its partner.",
    solution: "function isValid(s) {\n  const pairs = { ')': '(', ']': '[', '}': '{' };\n  const stack = [];\n  for (const ch of s) {\n    if (pairs[ch]) {\n      if (stack.pop() !== pairs[ch]) return false;\n    } else stack.push(ch);\n  }\n  return stack.length === 0;\n}\n",
    tests: [
      { args: ["()"], expected: true },
      { args: ["()[]{}"], expected: true },
      { args: ["(]"], expected: false },
      { args: ["([)]"], expected: false },
      { args: ["{[]}"], expected: true },
      { args: ["(("], expected: false },
    ],
  },
  {
    title: "Palindrome Check", topic: "Data Structures", difficulty: "Easy", functionName: "isPalindrome",
    statement: "Return true if the text reads the same forwards and backwards. Ignore spaces, punctuation and upper or lower case.",
    starterCode: "function isPalindrome(s) {\n  // return true or false\n}\n",
    hint: "Clean the string first (letters and digits only, lower case), then compare both ends moving inwards.",
    solution: "function isPalindrome(s) {\n  const t = s.toLowerCase().replace(/[^a-z0-9]/g, \"\");\n  let i = 0, j = t.length - 1;\n  while (i < j) {\n    if (t[i++] !== t[j--]) return false;\n  }\n  return true;\n}\n",
    tests: [
      { args: ["A man, a plan, a canal: Panama"], expected: true },
      { args: ["race a car"], expected: false },
      { args: [""], expected: true },
      { args: ["No lemon, no melon"], expected: true },
    ],
  },
  {
    title: "First Unique Character", topic: "Data Structures", difficulty: "Medium", functionName: "firstUniqChar",
    statement: "Return the position of the first character that appears only once in the string. Return -1 if there is none.",
    starterCode: "function firstUniqChar(s) {\n  // return an index, or -1\n}\n",
    hint: "Count how many times each character appears, then scan again for the first one with a count of 1.",
    solution: "function firstUniqChar(s) {\n  const count = {};\n  for (const ch of s) count[ch] = (count[ch] || 0) + 1;\n  for (let i = 0; i < s.length; i++) if (count[s[i]] === 1) return i;\n  return -1;\n}\n",
    tests: [
      { args: ["leetcode"], expected: 0 },
      { args: ["loveleetcode"], expected: 2 },
      { args: ["aabb"], expected: -1 },
      { args: ["z"], expected: 0 },
    ],
  },
  {
    title: "FizzBuzz", topic: "Algorithms", difficulty: "Easy", functionName: "fizzBuzz",
    statement: "Return an array of strings for the numbers 1 to n. Use \"Fizz\" for multiples of 3, \"Buzz\" for multiples of 5, \"FizzBuzz\" for both, otherwise the number as a string.",
    starterCode: "function fizzBuzz(n) {\n  // return an array of strings\n}\n",
    hint: "Check for multiples of both 3 and 5 first.",
    solution: "function fizzBuzz(n) {\n  const out = [];\n  for (let i = 1; i <= n; i++) {\n    if (i % 15 === 0) out.push(\"FizzBuzz\");\n    else if (i % 3 === 0) out.push(\"Fizz\");\n    else if (i % 5 === 0) out.push(\"Buzz\");\n    else out.push(String(i));\n  }\n  return out;\n}\n",
    tests: [
      { args: [5], expected: ["1", "2", "Fizz", "4", "Buzz"] },
      { args: [1], expected: ["1"] },
      { args: [15], expected: ["1", "2", "Fizz", "4", "Buzz", "Fizz", "7", "8", "Fizz", "Buzz", "11", "Fizz", "13", "14", "FizzBuzz"] },
    ],
  },
  {
    title: "Binary Search", topic: "Algorithms", difficulty: "Easy", companyTag: "TCS", functionName: "search",
    statement: "The array is sorted from smallest to largest. Return the position of the target, or -1 if it is not there. Aim for O(log n).",
    starterCode: "function search(nums, target) {\n  // return an index, or -1\n}\n",
    hint: "Keep a low and a high position. Look at the middle and throw away the half that cannot hold the target.",
    solution: "function search(nums, target) {\n  let lo = 0, hi = nums.length - 1;\n  while (lo <= hi) {\n    const mid = Math.floor((lo + hi) / 2);\n    if (nums[mid] === target) return mid;\n    if (nums[mid] < target) lo = mid + 1;\n    else hi = mid - 1;\n  }\n  return -1;\n}\n",
    tests: [
      { args: [[-1, 0, 3, 5, 9, 12], 9], expected: 4 },
      { args: [[-1, 0, 3, 5, 9, 12], 2], expected: -1 },
      { args: [[5], 5], expected: 0 },
      { args: [[], 1], expected: -1 },
      { args: [[1, 3, 5, 7, 9, 11, 13], 13], expected: 6 },
    ],
  },
  {
    title: "Maximum Subarray", topic: "Algorithms", difficulty: "Medium", companyTag: "Cognizant", functionName: "maxSubArray",
    statement: "Find the contiguous part of the array with the largest sum and return that sum. The array has at least one number and may have negatives.",
    starterCode: "function maxSubArray(nums) {\n  // return the largest sum\n}\n",
    hint: "Walk through once. At each number, either extend the running sum or start fresh from this number.",
    solution: "function maxSubArray(nums) {\n  let best = nums[0], run = nums[0];\n  for (let i = 1; i < nums.length; i++) {\n    run = Math.max(nums[i], run + nums[i]);\n    best = Math.max(best, run);\n  }\n  return best;\n}\n",
    tests: [
      { args: [[-2, 1, -3, 4, -1, 2, 1, -5, 4]], expected: 6 },
      { args: [[1]], expected: 1 },
      { args: [[5, 4, -1, 7, 8]], expected: 23 },
      { args: [[-3, -1, -2]], expected: -1 },
    ],
  },
];

const booths = [
  { recruiterName: "TCS", role: "Digital Developer", requiredSkills: ["Data Structures", "Algorithms", "OOP"], capacity: 4, slotTime: "10:00 AM" },
  { recruiterName: "Infosys", role: "Systems Engineer", requiredSkills: ["Operating Systems", "Computer Networks"], capacity: 3, slotTime: "10:30 AM" },
  { recruiterName: "Wipro", role: "Full-Stack Trainee", requiredSkills: ["Data Structures", "Web Development"], capacity: 3, slotTime: "11:00 AM" },
  { recruiterName: "Accenture", role: "Application Developer", requiredSkills: ["OOP", "Web Development", "DBMS"], capacity: 3, slotTime: "11:30 AM" },
  { recruiterName: "Cognizant", role: "Programmer Analyst", requiredSkills: ["Algorithms", "Computer Networks", "Operating Systems"], capacity: 3, slotTime: "12:00 PM" },
];

// Demo logins (change these before ever deploying publicly)
const ADMIN = { name: "Placement Cell", email: "admin@skillmatch.dev", password: "admin1234", role: "admin" };
const DEMO = { name: "Demo Student", email: "demo@skillmatch.dev", password: "demo1234", role: "student" };

// Sample profile so the resume page isn't empty when you demo it. Replace with real details in the app.
const DEMO_PROFILE = {
  profile: {
    headline: "B.Tech CSE student | Full-stack and algorithms",
    summary: "Final-year computer science student who practices daily with an adaptive queue and enjoys building web apps.",
    phone: "+91 90000 00000",
    location: "Dehradun, Uttarakhand",
    college: "Graphic Era Hill University",
    branch: "Computer Science and Engineering",
    year: "4th year",
    targetRole: "Software Engineer",
    github: "github.com/demo-student",
    linkedin: "linkedin.com/in/demo-student",
  },
  education: [
    { school: "Graphic Era Hill University", degree: "B.Tech, Computer Science and Engineering", years: "2023 - 2027", score: "CGPA 8.2" },
  ],
  projects: [
    { title: "SkillMatch", tech: "MongoDB, Express, React, Node", description: "Placement-prep app with an adaptive practice queue and stable job fair matching." },
  ],
  extraSkills: ["JavaScript", "React", "Node.js", "MongoDB", "Git"],
  achievements: ["Smart India Hackathon participant"],
};

function demoHistory() {
  // A believable two weeks of practice. Each topic: attempts, correct answers,
  // and how many days ago it was last practiced (so some topics are stale).
  const plan = [
    { topic: "Data Structures", attempted: 15, correct: 12, lastAgo: 0 },
    { topic: "OOP", attempted: 10, correct: 7, lastAgo: 1 },
    { topic: "Web Development", attempted: 9, correct: 6, lastAgo: 2 },
    { topic: "Operating Systems", attempted: 9, correct: 5, lastAgo: 3 },
    { topic: "DBMS", attempted: 8, correct: 3, lastAgo: 6 },
    { topic: "Computer Networks", attempted: 6, correct: 2, lastAgo: 8 },
    { topic: "Algorithms", attempted: 8, correct: 5, lastAgo: 4 },
  ];
  const restDays = new Set([4, 9]);
  const history = [];
  const topicStats = [];
  for (const t of plan) {
    let lastAt = null;
    for (let i = 0; i < t.attempted; i++) {
      let d;
      do {
        d = t.lastAgo + Math.floor(Math.random() * (13 - t.lastAgo));
      } while (restDays.has(d) && !(i === 0));
      if (i === 0) d = t.lastAgo; // make sure the most recent attempt lands on lastAgo
      const at = new Date(Date.now() - d * 864e5 - Math.floor(Math.random() * 5) * 36e5);
      history.push({ topic: t.topic, correct: i < t.correct, at });
      if (!lastAt || at > lastAt) lastAt = at;
    }
    topicStats.push({ topic: t.topic, attempted: t.attempted, correct: t.correct, lastPracticedAt: lastAt });
  }
  history.sort((a, b) => a.at - b.at);
  return { topicStats, history };
}

async function seed() {
  await connectDB();
  await Question.deleteMany({});
  await Booth.deleteMany({});
  await Problem.deleteMany({});
  await User.deleteMany({ email: { $in: [ADMIN.email, DEMO.email] } });

  await Question.insertMany(questions);
  await Booth.insertMany(booths);
  await Problem.insertMany(problems.map((p) => ({ ...p, tests: JSON.stringify(p.tests) })));

  await User.create({ ...ADMIN, password: await bcrypt.hash(ADMIN.password, 10) });
  await User.create({ ...DEMO, password: await bcrypt.hash(DEMO.password, 10), ...demoHistory(), ...DEMO_PROFILE });

  console.log(`Seeded ${questions.length} questions, ${problems.length} coding problems, ${booths.length} booths, 1 admin, 1 demo student.`);
  console.log(`  Admin   -> ${ADMIN.email} / ${ADMIN.password}`);
  console.log(`  Student -> ${DEMO.email} / ${DEMO.password}`);
  await mongoose.connection.close();
}

seed();
