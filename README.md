# SkillMatch: Adaptive Practice Queue and Job Fair Matching

One app for placement season.

- **Students** practice interview questions. A priority queue (a max-heap) always serves the topic that needs them most.
- **The placement cell** sets up job fair booths and runs a stable matching (Gale-Shapley style) that seats students fairly.

Team Kishori, CSE27-010. Mentor: Dr. Ajay Narayan Shukla.

## Run it (two terminals)

You need Node.js and a MongoDB database (local, or a free MongoDB Atlas cluster).

```bash
# Terminal 1: backend
cd backend
npm install
cp .env.example .env        # then open .env and set MONGODB_URI and JWT_SECRET
npm run seed                # loads 41 questions, 8 coding problems, 5 booths and two demo logins
npm run dev                 # API on http://localhost:5000

# Terminal 2: frontend
cd frontend
npm install
npm run dev                 # app on http://localhost:5173
```

Atlas users: in Atlas go to Network Access and add your current IP address, or the app can't connect.

Demo logins (created by `npm run seed`, change them before any public deployment):

| Role | Email | Password |
|---|---|---|
| Student | demo@skillmatch.dev | demo1234 |
| Profile and Resume (student) | Fill in details, projects and skills. The resume page builds a one-page resume with your practice record added automatically. "Download as PDF" uses the browser's print dialog |
| Placement cell (admin) | admin@skillmatch.dev | admin1234 |

The login page has one-click buttons for both.

## What's in the prototype

| Screen | What it shows |
|---|---|
| Landing | A live priority heap you can play with, without logging in |
| Today (student) | Next topic in the queue and why, streak, 14-day activity, fit with booths |
| Practice (student) | Question, written answer, ideal answer, self-grade. The queue re-ranks live after each answer. Switch between a ranked list and the real heap tree and array. Filter by difficulty. Keys: 1 = right, 2 = missed, Enter = next |
| Code (student) | Pick a problem or press "Pick for me" (the queue chooses the topic). Write JavaScript in an editor, run it against test cases in the browser, and get a pass or fail per test. A solve moves the topic in the queue. Showing the solution counts as a miss |
| Job fair (student) | Drag or use arrows to rank booths. A ring shows skill fit. Shows your seat and time slot once matched |
| Profile and Resume (student) | Fill in details, projects and skills. The resume page builds a one-page resume with your practice record added automatically. "Download as PDF" uses the browser's print dialog |
| Placement cell (admin) | Add and remove booths, add 20 demo students so the room looks full |
| Matching lab (admin) | Run the match and watch every step: ask, hold, bump, reject. Then see stable matching next to first-come first-served, and the final schedule with time slots (printable) |

## Sample data vs real logic

- **Sample data:** the 41 questions, 8 coding problems, 5 booths, the demo student's history and profile, and the 20 generated demo students. All of it is loaded by `npm run seed` or the "Add 20 demo students" button.
- **Real logic:** the practice queue is recalculated from the student's actual answers on every request. The matching runs live on whatever students and booths exist in the database. Coding tests really run your code. Nothing is hard-coded to look right.
- **Answer rule:** a student cannot see the ideal answer until they have written at least one letter or digit, and the box locks once they look. The server checks this too.

## Show it in 5 minutes (suggested order)

1. **Landing page.** Click "Got it wrong" on the top topic. Say: "Every topic has a priority. The highest sits at the root of a heap. After an answer it re-sorts."
2. **Log in as the demo student, open Practice.** Answer one question. Point at the message "moves down from #1 to #3" and the Heap view.
3. **Job fair page.** Show the fit rings and reorder two booths.
4. **Log in as the placement cell, open Placement cell.** Click "Add 20 demo students", then "Open the matching lab".
5. **Matching lab.** Run the match, let it play at 2×, then skip to the result. Point at the table: stable matching has 0 blocking pairs, first-come first-served has many.
6. **Terminal (optional).** `node backend/benchmark.js` prints the same comparison without a database.

## Algorithms

- `backend/algorithms/practiceQueue.js`: MaxHeap. `priority = (1 - accuracy) * 70 + min(daysSincePractice, 30) * 5`. A topic you've never tried counts as 0% accurate.
- `backend/algorithms/matching.js`: deferred acceptance. Students propose down their list, booths hold their best fits up to capacity and bump the worst. Also contains the first-come first-served baseline and the evaluation (average fit, first-choice %, blocking pairs).
- `backend/benchmark.js`: standalone comparison, no database needed.

## Project structure

```
backend/
  algorithms/     the two algorithms
  controllers/    practice, match, booth, auth, demo helpers
  models/         User, Question, Booth
  routes/         API endpoints
  seed.js         question bank, booths, demo logins
frontend/src/
  pages/          Landing, Auth, Home, Practice, Fair, AdminHome, MatchLab
  components/     HeapTree, QueueList, Shell
  lib/            browser copy of the queue (landing demo only), colours, topics
```

## Not built yet

- AI helper that tags questions by topic
- Coding in languages other than JavaScript (tests run in the browser, so a result can be faked by calling the API directly)
- Recruiter accounts (booths are set up by the placement cell for now)
- Deployment (Vercel / Render / Atlas)
- Automated tests

## Security notes

- Real secrets live only in `backend/.env`, which is git-ignored. `.env.example` has placeholders only.
- Sign-up always creates a student. Admin accounts come from `npm run seed`.
