// Fictional demonstration data used by scripts/seed.mjs.
// Question format: [difficulty, text, [4 options], correctIndex, explanation]

export const PASSWORDS = { admin: "Admin@123", instructor: "Instructor@123", student: "Student@123" };

export const admins = [{ name: "Site Admin", email: "admin@studylab.test" }];

export const instructors = [
  { name: "Dr. Ananya Rao", email: "instructor@studylab.test" },
  { name: "Prof. Vikram Menon", email: "vikram.menon@studylab.test" },
];

// The first student is the demo login.
export const students = [
  { name: "Rahul Sharma", email: "student@studylab.test", roll: "SL2026001", base: 0.8 },
  { name: "Priya Nair", email: "priya.nair@studylab.test", roll: "SL2026002", base: 0.9 },
  { name: "Arjun Reddy", email: "arjun.reddy@studylab.test", roll: "SL2026003", base: 0.55 },
  { name: "Sneha Iyer", email: "sneha.iyer@studylab.test", roll: "SL2026004", base: 0.75 },
  { name: "Karthik Varma", email: "karthik.varma@studylab.test", roll: "SL2026005", base: 0.4 },
  { name: "Meera Joshi", email: "meera.joshi@studylab.test", roll: "SL2026006", base: 0.85 },
  { name: "Aditya Singh", email: "aditya.singh@studylab.test", roll: "SL2026007", base: 0.6 },
  { name: "Divya Pillai", email: "divya.pillai@studylab.test", roll: "SL2026008", base: 0.7 },
  { name: "Rohan Gupta", email: "rohan.gupta@studylab.test", roll: "SL2026009", base: 0.35 },
  { name: "Fatima Khan", email: "fatima.khan@studylab.test", roll: "SL2026010", base: 0.65 },
];

export const courses = [
  {
    code: "CS101",
    title: "Web Development Fundamentals",
    description: "Building blocks of the modern web: markup, styling, JavaScript, HTTP and React.",
    instructor: 0,
    students: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    topics: [
      {
        name: "HTML & CSS",
        material: {
          title: "HTML & CSS essentials",
          content:
            "HTML describes the structure of a page using elements such as headings, paragraphs, lists, links and forms. Semantic elements (header, nav, main, article, footer) tell browsers and screen readers what each part means.\n\nCSS controls presentation. A rule has a selector and declarations. Specificity decides which rule wins: inline styles beat ids, ids beat classes, classes beat element selectors. The box model is content + padding + border + margin; box-sizing: border-box makes width include padding and border.\n\nFlexbox lays items out along one axis (justify-content for the main axis, align-items for the cross axis). Grid lays items out in rows and columns. Media queries apply rules at particular screen widths, which is the basis of responsive design.",
        },
        link: { title: "MDN: Learn HTML and CSS", url: "https://developer.mozilla.org/en-US/docs/Learn" },
        questions: [
          ["easy", "Which HTML element is used for the largest heading?", ["<heading>", "<h6>", "<h1>", "<head>"], 2, "<h1> is the top-level heading; <h6> is the smallest."],
          ["easy", "Which CSS property changes the text colour of an element?", ["font-color", "color", "text-style", "foreground"], 1, "The color property sets the text colour."],
          ["medium", "With box-sizing: border-box, an element with width 200px, padding 20px and border 5px has a total rendered width of:", ["200px", "240px", "250px", "225px"], 0, "border-box includes padding and border inside the declared width."],
          ["medium", "Which selector has the highest specificity?", ["div p", ".card .title", "#main", "p.title"], 2, "An id selector outranks any number of class or element selectors."],
        ],
      },
      {
        name: "JavaScript Basics",
        material: {
          title: "JavaScript basics: variables, types and functions",
          content:
            "JavaScript has three ways to declare variables. var is function scoped and hoisted. let and const are block scoped; const cannot be reassigned, although the object it points to can still change.\n\nPrimitive types are string, number, boolean, null, undefined, bigint and symbol. typeof null returns 'object' for historical reasons. == compares after type coercion, === compares value and type without coercion, so prefer ===.\n\nFunctions are values. Arrow functions do not have their own this. A closure is a function that remembers variables from the scope where it was created.\n\nArrays have helpful methods: map returns a new array of transformed items, filter keeps items that pass a test, reduce combines items into one value. Promises and async/await handle asynchronous work such as network requests.",
        },
        link: { title: "javascript.info: The Modern JavaScript Tutorial", url: "https://javascript.info/" },
        questions: [
          ["easy", "Which keyword declares a block-scoped variable that cannot be reassigned?", ["var", "let", "const", "static"], 2, "const is block scoped and cannot be reassigned."],
          ["easy", "What does the expression typeof null evaluate to?", ["'null'", "'undefined'", "'object'", "'number'"], 2, "A long-standing quirk: typeof null is 'object'."],
          ["medium", "What is the result of [1, 2, 3].map(x => x * 2)?", ["[2, 4, 6]", "6", "[1, 2, 3, 1, 2, 3]", "undefined"], 0, "map returns a new array with each item transformed."],
          ["hard", "What does this code log?  for (var i = 0; i < 3; i++) { setTimeout(() => console.log(i), 0); }", ["0 1 2", "3 3 3", "0 0 0", "undefined three times"], 1, "var is function scoped, so all callbacks share one i, which is 3 when they run."],
        ],
      },
      {
        name: "HTTP & REST APIs",
        material: {
          title: "HTTP and REST in one page",
          content:
            "HTTP is a request/response protocol. A request has a method, a URL, headers and an optional body. GET reads data, POST creates, PUT replaces, PATCH partially updates and DELETE removes. GET, PUT and DELETE are idempotent: repeating them has the same effect as doing them once.\n\nStatus codes: 2xx success (200 OK, 201 Created, 204 No Content), 3xx redirection, 4xx client errors (400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 409 Conflict) and 5xx server errors.\n\nREST models an application as resources identified by URLs, for example /courses/12/students. The server is stateless: each request carries everything needed to process it, usually including a token or cookie for authentication. JSON is the usual data format.",
        },
        questions: [
          ["easy", "Which HTTP status code means the requested resource was not found?", ["200", "301", "404", "500"], 2, "404 Not Found."],
          ["easy", "Which HTTP method is normally used to create a new resource?", ["GET", "POST", "DELETE", "HEAD"], 1, "POST creates a resource."],
          ["medium", "A logged-in user requests a page they are not allowed to see. The most appropriate status code is:", ["401 Unauthorized", "403 Forbidden", "404 Not Found", "400 Bad Request"], 1, "403 means the server knows who you are but refuses access."],
          ["medium", "Which of these methods is NOT idempotent?", ["GET", "PUT", "DELETE", "POST"], 3, "Repeating a POST may create several resources."],
        ],
      },
      {
        name: "React Fundamentals",
        material: {
          title: "React fundamentals: components, props and state",
          content:
            "A React app is a tree of components. A component is a function that returns JSX. Data flows down through props, which are read-only. State is data that a component owns and can change; calling the setter from useState schedules a re-render.\n\nuseEffect runs side effects after render, such as fetching data or starting a timer. Its dependency array controls when it re-runs; an empty array means once after the first render. A cleanup function returned from the effect runs before the next effect and on unmount.\n\nWhen rendering a list, every item needs a stable, unique key so React can match items between renders. Lifting state up means moving shared state to the closest common parent.",
        },
        questions: [
          ["easy", "In React, data is passed from a parent component to a child using:", ["state", "props", "refs", "context only"], 1, "Props flow from parent to child."],
          ["easy", "Which hook adds local state to a function component?", ["useEffect", "useMemo", "useState", "useRef"], 2, "useState returns a value and a setter."],
          ["medium", "A useEffect with an empty dependency array ([]) runs:", ["on every render", "only after the first render", "never", "only when props change"], 1, "An empty array means there are no dependencies that could trigger a re-run."],
          ["medium", "Why does React need a key on each item of a rendered list?", ["To style the items", "To identify items between renders", "To sort the list", "To make items clickable"], 1, "Keys let React match old and new items efficiently and keep their state."],
        ],
      },
    ],
  },
  {
    code: "CS202",
    title: "Database Management Systems",
    description: "Relational databases from the data model to SQL, normalization and transactions.",
    instructor: 0,
    students: [0, 1, 2, 3, 4, 5, 6],
    topics: [
      {
        name: "Relational Model",
        material: {
          title: "The relational model",
          content:
            "A relational database stores data in tables (relations). Each row (tuple) is one record and each column (attribute) has a domain of allowed values.\n\nA primary key uniquely identifies a row and cannot be NULL. A candidate key is any minimal set of columns that could serve as the primary key. A foreign key is a column that refers to the primary key of another table; it enforces referential integrity, meaning you cannot reference a row that does not exist.\n\nRelationships are one-to-one, one-to-many or many-to-many. A many-to-many relationship is implemented with a junction table holding two foreign keys, for example enrollments(student_id, course_id).",
        },
        questions: [
          ["easy", "A column that uniquely identifies each row in a table is called a:", ["foreign key", "primary key", "index", "view"], 1, "The primary key uniquely identifies a row."],
          ["easy", "A foreign key is used to:", ["speed up queries", "encrypt a column", "link a row to a row in another table", "store large files"], 2, "It references the primary key of another table."],
          ["medium", "A many-to-many relationship between students and courses is best implemented with:", ["a junction table with two foreign keys", "a list column in students", "duplicate rows in courses", "one foreign key in courses"], 0, "A junction table such as enrollments resolves many-to-many."],
          ["medium", "Referential integrity guarantees that:", ["every table has an index", "a foreign key value always matches an existing row", "no column is NULL", "rows are sorted"], 1, "A foreign key cannot point to a missing row."],
        ],
      },
      {
        name: "SQL Queries",
        material: {
          title: "SQL query cheat sheet",
          content:
            "SELECT columns FROM table WHERE condition ORDER BY column LIMIT n is the basic shape of a query.\n\nJOIN combines rows from two tables. INNER JOIN keeps only matching rows. LEFT JOIN keeps every row from the left table and fills missing right-side columns with NULL.\n\nGROUP BY collapses rows into groups so aggregate functions (COUNT, SUM, AVG, MIN, MAX) return one value per group. WHERE filters rows before grouping; HAVING filters groups after aggregation.\n\nCOUNT(*) counts rows, COUNT(column) counts non-NULL values. DISTINCT removes duplicates. Subqueries and common table expressions (WITH) let you build a query in steps.",
        },
        link: { title: "PostgreSQL tutorial: SQL language", url: "https://www.postgresql.org/docs/current/tutorial-sql.html" },
        questions: [
          ["easy", "Which clause filters rows before they are grouped?", ["HAVING", "WHERE", "ORDER BY", "GROUP BY"], 1, "WHERE filters rows; HAVING filters groups."],
          ["easy", "Which aggregate function returns the number of rows?", ["SUM", "COUNT", "TOTAL", "LENGTH"], 1, "COUNT(*) counts rows."],
          ["medium", "A LEFT JOIN between students and attempts returns:", ["only students with attempts", "only attempts without students", "all students, with NULLs where no attempt exists", "the cartesian product"], 2, "LEFT JOIN keeps every row of the left table."],
          ["hard", "To list only courses having more than 30 enrolled students you would use:", ["WHERE COUNT(*) > 30", "HAVING COUNT(*) > 30", "LIMIT 30", "ORDER BY COUNT(*) > 30"], 1, "Conditions on aggregates belong in HAVING."],
        ],
      },
      {
        name: "Normalization",
        material: {
          title: "Normalization: 1NF, 2NF, 3NF",
          content:
            "Normalization organises tables to reduce redundancy and avoid update, insert and delete anomalies.\n\nFirst normal form (1NF): every column holds a single atomic value; no repeating groups or lists.\n\nSecond normal form (2NF): the table is in 1NF and every non-key column depends on the whole primary key, not on part of a composite key (no partial dependency).\n\nThird normal form (3NF): the table is in 2NF and no non-key column depends on another non-key column (no transitive dependency). For example, storing department_name in an employees table that already has department_id is a transitive dependency.\n\nA functional dependency X -> Y means that the value of X determines the value of Y. Denormalization deliberately reintroduces redundancy to speed up reads.",
        },
        link: { title: "Database normalization explained", url: "https://en.wikipedia.org/wiki/Database_normalization" },
        questions: [
          ["easy", "The main goal of normalization is to:", ["make queries longer", "reduce redundancy and anomalies", "encrypt data", "add more indexes"], 1, "Normalization removes redundant data and the anomalies it causes."],
          ["medium", "A table storing several phone numbers in one comma-separated column violates:", ["1NF", "2NF", "3NF", "BCNF only"], 0, "1NF requires atomic values."],
          ["medium", "A partial dependency (a non-key column depending on part of a composite key) violates:", ["1NF", "2NF", "3NF", "no normal form"], 1, "2NF forbids partial dependencies."],
          ["hard", "employees(emp_id, dept_id, dept_name) where dept_id -> dept_name violates 3NF because of a:", ["partial dependency", "multivalued attribute", "transitive dependency", "missing primary key"], 2, "dept_name depends on dept_id, a non-key column."],
        ],
      },
      {
        name: "Transactions & Indexing",
        material: {
          title: "Transactions and indexes",
          content:
            "A transaction is a group of statements that succeed or fail together. ACID: Atomicity (all or nothing), Consistency (rules always hold), Isolation (concurrent transactions do not interfere) and Durability (committed data survives a crash). COMMIT makes changes permanent and ROLLBACK undoes them.\n\nAn index is a data structure, usually a B-tree, that lets the database find rows without scanning the whole table. Indexes speed up reads on the indexed columns but slow down writes slightly, because the index must be updated too. A unique index also enforces uniqueness.",
        },
        questions: [
          ["easy", "In ACID, the 'A' stands for:", ["Availability", "Atomicity", "Accuracy", "Authorization"], 1, "Atomicity: all or nothing."],
          ["easy", "Which statement undoes the changes of the current transaction?", ["COMMIT", "SAVE", "ROLLBACK", "UNDO TABLE"], 2, "ROLLBACK reverts uncommitted changes."],
          ["medium", "Adding an index on a column generally:", ["speeds up reads and slows down writes", "slows down reads and speeds up writes", "has no effect on performance", "removes duplicate rows"], 0, "Lookups get faster; inserts and updates must maintain the index."],
          ["medium", "The ACID property that keeps committed data safe after a power failure is:", ["Isolation", "Consistency", "Durability", "Atomicity"], 2, "Durability."],
        ],
      },
    ],
  },
  {
    code: "CS303",
    title: "Data Structures & Algorithms",
    description: "Core data structures and the analysis of algorithms.",
    instructor: 1,
    students: [2, 3, 4, 5, 6, 7, 8, 9],
    topics: [
      {
        name: "Arrays & Strings",
        material: {
          title: "Arrays and strings",
          content:
            "An array stores elements in contiguous memory, so reading by index is O(1). Inserting or deleting in the middle is O(n) because later elements must shift. Searching an unsorted array is O(n); a sorted array allows binary search in O(log n).\n\nStrings are sequences of characters and are immutable in many languages. Two-pointer and sliding-window techniques solve many array and string problems in linear time.",
        },
        questions: [
          ["easy", "Accessing an array element by its index takes:", ["O(1)", "O(n)", "O(log n)", "O(n log n)"], 0, "Index access is constant time."],
          ["easy", "Binary search requires the array to be:", ["empty", "sorted", "of even length", "made of strings"], 1, "It relies on order to discard half the range."],
          ["medium", "Inserting an element at the beginning of an array of n elements takes:", ["O(1)", "O(log n)", "O(n)", "O(n^2)"], 2, "All existing elements shift by one."],
          ["medium", "The worst-case time of binary search on n sorted items is:", ["O(n)", "O(log n)", "O(1)", "O(n log n)"], 1, "The range halves each step."],
        ],
      },
      {
        name: "Linked Lists & Stacks",
        material: {
          title: "Linked lists, stacks and queues",
          content:
            "A linked list is a chain of nodes where each node holds a value and a pointer to the next node. Inserting at the head is O(1) but reaching the k-th element is O(k).\n\nA stack is last-in first-out (LIFO): push and pop happen at the top. Function calls use a call stack. A queue is first-in first-out (FIFO): enqueue at the back, dequeue from the front.",
        },
        questions: [
          ["easy", "A stack follows which order?", ["FIFO", "LIFO", "Sorted", "Random"], 1, "Last in, first out."],
          ["easy", "Inserting at the head of a singly linked list takes:", ["O(1)", "O(n)", "O(log n)", "O(n^2)"], 0, "Only the head pointer changes."],
          ["medium", "Which structure is the natural choice for an undo feature?", ["Queue", "Stack", "Hash table", "Heap"], 1, "The most recent action is undone first."],
          ["medium", "Reaching the middle element of a singly linked list of n nodes takes:", ["O(1)", "O(log n)", "O(n)", "O(n log n)"], 2, "Nodes must be followed one by one."],
        ],
      },
      {
        name: "Trees & Graphs",
        material: {
          title: "Trees and graphs",
          content:
            "A binary search tree keeps smaller keys in the left subtree and larger keys in the right subtree, so search is O(h) where h is the height; O(log n) when balanced. Inorder traversal of a BST visits keys in sorted order.\n\nA graph is a set of vertices and edges. Breadth-first search uses a queue and finds shortest paths in unweighted graphs. Depth-first search uses a stack or recursion.",
        },
        questions: [
          ["easy", "An inorder traversal of a binary search tree visits keys in:", ["random order", "sorted order", "reverse insertion order", "level order"], 1, "Left, node, right yields ascending keys."],
          ["medium", "Breadth-first search uses which data structure?", ["Stack", "Queue", "Heap", "Set only"], 1, "A queue processes vertices level by level."],
          ["medium", "Searching a balanced binary search tree of n nodes takes:", ["O(1)", "O(log n)", "O(n)", "O(n^2)"], 1, "The height is about log n."],
          ["hard", "The shortest path in an unweighted graph is found by:", ["DFS", "BFS", "Inorder traversal", "Bubble sort"], 1, "BFS reaches vertices in order of distance."],
        ],
      },
      {
        name: "Sorting & Complexity",
        material: {
          title: "Sorting algorithms and Big-O",
          content:
            "Big-O notation describes how running time grows with input size. Bubble, insertion and selection sort are O(n^2). Merge sort is O(n log n) in every case and is stable but needs extra memory. Quick sort is O(n log n) on average and O(n^2) in the worst case, for example with a bad pivot on already sorted input.",
        },
        questions: [
          ["easy", "The worst-case time complexity of bubble sort is:", ["O(n)", "O(n log n)", "O(n^2)", "O(log n)"], 2, "Nested passes over the array."],
          ["medium", "Which sorting algorithm is O(n log n) in the worst case?", ["Quick sort", "Merge sort", "Insertion sort", "Selection sort"], 1, "Merge sort always splits evenly."],
          ["medium", "Quick sort's worst case of O(n^2) happens when:", ["the pivot always splits evenly", "the pivot is always the smallest or largest item", "the array has duplicates", "the array is short"], 1, "Unbalanced partitions give n levels."],
          ["hard", "An algorithm that halves the problem each step and does O(n) work per level runs in:", ["O(n)", "O(n log n)", "O(n^2)", "O(log n)"], 1, "log n levels times n work."],
        ],
      },
    ],
  },
];

// AI-generated questions still waiting for instructor review (CS101, React Fundamentals).
export const aiDrafts = [
  ["medium", "What happens when you call a state setter from useState with a new value?", ["The DOM is edited directly", "React schedules a re-render of the component", "The page reloads", "Props of the parent change"], 1, "Setting state schedules a re-render with the new value.", "draft"],
  ["hard", "Why should you not mutate a state array with push() in React?", ["push is slower than concat", "React compares references, so the change may not trigger a re-render", "Arrays cannot be stored in state", "push only works on props"], 1, "State should be replaced with a new array so React sees a new reference.", "draft"],
  ["easy", "JSX is best described as:", ["a template language that runs in the database", "a syntax extension that lets you write markup inside JavaScript", "a CSS preprocessor", "a browser API"], 1, "JSX compiles to JavaScript function calls.", "draft"],
  ["easy", "React was created by which company?", ["Google", "Meta (Facebook)", "Microsoft", "Amazon"], 1, "React was open-sourced by Facebook in 2013.", "rejected"],
];

// topics: indexes into the course's topics; perTopic: how many questions from each.
export const assessments = [
  { course: "CS101", title: "Quiz 1: HTML, CSS & JavaScript", description: "Covers HTML, CSS and JavaScript basics.", duration: 15, pass: 50, status: "published", released: true, topics: [0, 1], perTopic: 4, daysAgo: 18, takers: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] },
  { course: "CS101", title: "Quiz 2: HTTP & React", description: "Covers HTTP, REST APIs and React fundamentals.", duration: 15, pass: 50, status: "published", released: false, topics: [2, 3], perTopic: 4, daysAgo: 6, takers: [0, 1, 2, 3, 5, 6, 7, 9] },
  { course: "CS101", title: "Web Development Final Practice Test", description: "Mixed questions from all four topics.", duration: 20, pass: 60, status: "published", released: false, topics: [0, 1, 2, 3], perTopic: 3, daysAgo: 2, takers: [1, 3, 5] },
  { course: "CS202", title: "Relational Model & SQL Quiz", description: "Keys, relationships and SQL queries.", duration: 15, pass: 50, status: "published", released: true, topics: [0, 1], perTopic: 4, daysAgo: 15, takers: [0, 1, 2, 3, 4, 5, 6] },
  { course: "CS202", title: "Normalization & Transactions Quiz", description: "Normal forms, ACID and indexing.", duration: 15, pass: 50, status: "published", released: true, topics: [2, 3], perTopic: 4, daysAgo: 8, takers: [0, 1, 2, 3, 4, 5, 6] },
  { course: "CS202", title: "DBMS Revision Test (draft)", description: "Not published yet.", duration: 30, pass: 60, status: "draft", released: false, topics: [0, 1, 2], perTopic: 2, daysAgo: 1, takers: [] },
  { course: "CS303", title: "DSA Midterm Quiz", description: "All four topics.", duration: 25, pass: 50, status: "published", released: true, topics: [0, 1, 2, 3], perTopic: 4, daysAgo: 12, takers: [2, 3, 4, 5, 6, 7, 8, 9] },
];

// Fixed results for the demo student so the dashboards always show a weak topic.
// key = "COURSE|Topic name" -> fraction of questions answered correctly.
export const demoStudentSkill = {
  "CS101|HTML & CSS": 1,
  "CS101|JavaScript Basics": 0.25,
  "CS101|HTTP & REST APIs": 0.75,
  "CS101|React Fundamentals": 0.75,
  "CS202|Relational Model": 1,
  "CS202|SQL Queries": 0.75,
  "CS202|Normalization": 0.25,
  "CS202|Transactions & Indexing": 0.75,
};

export const demoTips = {
  "CS101|JavaScript Basics":
    "Start with variable scope: write three tiny snippets using var, let and const inside a loop and predict the output before running them. Then practise map and filter on a small array until you can explain what each returns. Ten minutes a day in the browser console will fix most of these mistakes.",
  "CS202|Normalization":
    "Revise the three normal forms in order, and for each one memorise a single broken table that violates it. Then take a messy table such as orders with customer and product details and split it step by step into 1NF, 2NF and 3NF, naming the dependency you removed each time.",
};
