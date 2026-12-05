import { PracticeQuestion, TRACK_SCORECARD_CRITERIA } from "@/lib/practice/questionTypes";

export const DSA_QUESTIONS: PracticeQuestion[] = [
  {
    id: "dsa-linked-list-cycle",
    title: "Linked List Cycle",
    track: "dsa",
    difficulty: "beginner",
    durationMin: 20,
    supportedModes: ["ai", "peer"],
    skills: ["Linked Lists", "Two Pointers", "Space Optimization"],
    companyStyle: "Product company-style",
    nonSpoilerPreview:
      "Determine whether a singly linked list contains a cycle, and analyze time and memory trade-offs.",
    prompt:
      "Given `head`, the head of a singly linked list, determine if the linked list has a cycle in it.\n\nA cycle exists if some node in the list can be reached again by continuously following the `next` pointer. Return `true` if there is a cycle in the linked list, otherwise return `false`.\n\n**Constraints:**\n- The number of nodes in the list is in the range `[0, 10^4]`.\n- `-10^5 <= Node.val <= 10^5`\n- `pos` (internal test representation) is `-1` or a valid 0-indexed node position.\n\n**Follow-up:** Can you solve it using `O(1)` (constant) extra memory?",
    interviewerPrompt:
      "Guide the candidate from a brute-force visited-set approach (O(N) space) toward Floyd's Tortoise and Hare algorithm (O(1) space). Probe on why the fast and slow pointers are guaranteed to meet if a cycle exists, and verify they handle null heads, single-node lists, and `fast.next === null` safely without null-pointer dereferences.",
    reportPrompt:
      "Evaluate whether the candidate achieved O(N) time and O(1) space with Floyd's cycle-finding algorithm, handled empty/single-node edge cases cleanly, and clearly articulated the mathematical intuition behind pointer convergence.",
    followUpProbes: [
      "Why are slow and fast pointers guaranteed to meet inside the cycle rather than stepping past each other?",
      "What happens if the list is empty (`head === null`) or has only one node without a self-loop?",
      "How would you modify your algorithm to return the exact node where the cycle begins?",
      "When might a HashSet approach still be preferable despite its O(N) space cost?",
    ],
    hintsAvailable: true,
    hints: [
      "Think about how two runners moving at different speeds behave on a circular track.",
      "Initialize `slow = head` and `fast = head`. Move `slow` by 1 step and `fast` by 2 steps per iteration.",
      "Always check `fast !== null && fast.next !== null` before advancing `fast`.",
      "Consider what happens if the list is empty (`[]`) or has a single node (`[1]`).",
      "If `slow` and `fast` ever reference the exact same node object, a cycle exists.",
    ],
    reportCovers: [
      "Correctness on standard and edge-case inputs",
      "Algorithmic approach & O(1) space optimization",
      "Time & space complexity analysis",
      "Code clarity & verbal walkthrough",
    ],
    rubric: [
      "Identifies O(N) time and O(1) space using slow/fast pointers (or O(N) space hash set as baseline)",
      "Correctly guards against null head, single node, and fast.next === null",
      "Explains why slow and fast pointers are guaranteed to meet if a cycle exists",
      "Compares hash-set approach vs two-pointer approach trade-offs",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.dsa,
    starterCode: {
      javascript: `/**
 * Definition for singly-linked list node:
 * function ListNode(val) {
 *   this.val = val;
 *   this.next = null;
 * }
 */

/**
 * @param {ListNode | null} head
 * @return {boolean}
 */
function hasCycle(head) {
  // Write your solution here

}
`,
      python: `# Definition for singly-linked list.
# class ListNode:
#     def __init__(self, x):
#         self.val = x
#         self.next = None

def has_cycle(head):
    # Write your solution here
    pass
`,
    },
    referenceSolution: {
      javascript: `function hasCycle(head) {
  let slow = head;
  let fast = head;
  while (fast !== null && fast.next !== null) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow === fast) return true;
  }
  return false;
}`,
      python: `def has_cycle(head):
    slow = head
    fast = head
    while fast is not None and fast.next is not None:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            return True
    return False`,
    },
    testCases: [
      {
        id: "tc-1",
        label: "Cycle at index 1",
        inputDescription: "head = [3, 2, 0, -4], pos = 1",
        expectedDescription: "true",
        values: [3, 2, 0, -4],
        pos: 1,
        expected: true,
      },
      {
        id: "tc-2",
        label: "Two-node cycle",
        inputDescription: "head = [1, 2], pos = 0",
        expectedDescription: "true",
        values: [1, 2],
        pos: 0,
        expected: true,
      },
      {
        id: "tc-3",
        label: "Single node, no cycle",
        inputDescription: "head = [1], pos = -1",
        expectedDescription: "false",
        values: [1],
        pos: -1,
        expected: false,
      },
      {
        id: "tc-4",
        label: "Empty list",
        inputDescription: "head = [], pos = -1",
        expectedDescription: "false",
        values: [],
        pos: -1,
        expected: false,
      },
      {
        id: "tc-5",
        label: "Self-loop on single node",
        inputDescription: "head = [1], pos = 0",
        expectedDescription: "true",
        values: [1],
        pos: 0,
        expected: true,
        hidden: true,
      },
      {
        id: "tc-6",
        label: "Longer acyclic list",
        inputDescription: "head = [1, 2, 3, 4, 5], pos = -1",
        expectedDescription: "false",
        values: [1, 2, 3, 4, 5],
        pos: -1,
        expected: false,
        hidden: true,
      },
    ],
  },
  {
    id: "dsa-two-sum",
    title: "Two Sum",
    track: "dsa",
    difficulty: "beginner",
    durationMin: 20,
    supportedModes: ["ai", "peer"],
    skills: ["Hash Maps", "Arrays", "Time-Space Trade-off"],
    companyStyle: "Campus & product-style",
    nonSpoilerPreview:
      "Find two indices in an integer array whose values add up to a given target in better than O(N^2) time.",
    prompt:
      "Given an array of integers `nums` and an integer `target`, return the indices of the two numbers such that they add up to `target`.\n\nYou may assume that each input has **exactly one valid solution**, and you may not use the same element twice. You can return the answer in any order.\n\n**Examples:**\n- `nums = [2, 7, 11, 15], target = 9` -> `[0, 1]` (because `nums[0] + nums[1] == 9`)\n- `nums = [3, 2, 4], target = 6` -> `[1, 2]`\n- `nums = [3, 3], target = 6` -> `[0, 1]`\n\n**Constraints:**\n- `2 <= nums.length <= 10^4`\n- `-10^9 <= nums[i] <= 10^9`\n- `-10^9 <= target <= 10^9`\n- Only one valid answer exists.",
    interviewerPrompt:
      "Start by letting the candidate state the O(N^2) brute-force baseline, then prompt them to optimize to O(N) time using a hash map. Check that they do a single-pass (or careful two-pass) lookup so an element is never paired with itself (e.g., `nums = [3, 2, 4], target = 6`).",
    reportPrompt:
      "Assess whether the candidate implemented an O(N) time / O(N) space hash-map solution, avoided self-pairing on duplicate/half-target values, and clearly explained the time-space trade-off.",
    followUpProbes: [
      "What happens in your solution if `nums = [3, 3]` and `target = 6`? How do you avoid returning `[0, 0]`?",
      "If the input array were already sorted, could you solve this in O(1) extra space?",
      "How would your approach change if there could be multiple valid pairs or duplicate values?",
    ],
    hintsAvailable: true,
    hints: [
      "For each element `x`, what complement value do you need to find in the rest of the array?",
      "A hash map lets you check whether `target - x` was already seen in O(1) average time.",
      "Check for the complement in the map *before* inserting the current value's index so you never reuse the same index.",
    ],
    reportCovers: [
      "Hash map complement lookup correctness",
      "Handling duplicates without reusing the same index",
      "O(N) time and O(N) space complexity explanation",
    ],
    rubric: [
      "Moves from O(N^2) brute force to O(N) hash map solution",
      "Avoids using the same element twice (e.g. target = 6, nums = [3, 3])",
      "States O(N) time and O(N) space complexity clearly",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.dsa,
    starterCode: {
      javascript: `/**
 * @param {number[]} nums
 * @param {number} target
 * @return {number[]}
 */
function twoSum(nums, target) {
  // Write your solution here

}
`,
      python: `def two_sum(nums, target):
    # Write your solution here
    pass
`,
    },
    referenceSolution: {
      javascript: `function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) {
      return [seen.get(need), i];
    }
    seen.set(nums[i], i);
  }
  return [];
}`,
      python: `def two_sum(nums, target):
    seen = {}
    for i, num in enumerate(nums):
        need = target - num
        if need in seen:
            return [seen[need], i]
        seen[num] = i
    return []`,
    },
    testCases: [
      {
        id: "tc-1",
        label: "Standard sorted pair",
        inputDescription: "nums = [2, 7, 11, 15], target = 9",
        expectedDescription: "[0, 1]",
        values: [2, 7, 11, 15],
        target: 9,
        expected: [0, 1],
      },
      {
        id: "tc-2",
        label: "Non-adjacent pair",
        inputDescription: "nums = [3, 2, 4], target = 6",
        expectedDescription: "[1, 2]",
        values: [3, 2, 4],
        target: 6,
        expected: [1, 2],
      },
      {
        id: "tc-3",
        label: "Duplicate values summing to target",
        inputDescription: "nums = [3, 3], target = 6",
        expectedDescription: "[0, 1]",
        values: [3, 3],
        target: 6,
        expected: [0, 1],
      },
      {
        id: "tc-4",
        label: "Negative numbers",
        inputDescription: "nums = [-3, 4, 3, 90], target = 0",
        expectedDescription: "[0, 2]",
        values: [-3, 4, 3, 90],
        target: 0,
        expected: [0, 2],
        hidden: true,
      },
    ],
  },
  {
    id: "dsa-lru-cache",
    title: "LRU Cache",
    track: "dsa",
    difficulty: "intermediate",
    durationMin: 30,
    supportedModes: ["ai", "peer"],
    skills: ["Hash Maps", "Doubly Linked List", "Design"],
    companyStyle: "Backend engineer-style",
    nonSpoilerPreview:
      "Design a Least Recently Used (LRU) cache supporting O(1) get and put operations.",
    prompt:
      "Design a data structure that follows the constraints of a **Least Recently Used (LRU)** cache.\n\nImplement the `LRUCache` class:\n- `LRUCache(capacity)`: Initialize the LRU cache with positive size `capacity`.\n- `get(key)`: Return the value of the `key` if the key exists in the cache, otherwise return `-1`. Accessing a key marks it as most recently used.\n- `put(key, value)`: Update the value of the `key` if it exists (and mark it as most recently used). Otherwise, add the `key-value` pair to the cache. If the number of keys exceeds `capacity` from this operation, evict the **least recently used** key.\n\nBoth `get` and `put` must run in **O(1) average time complexity**.\n\n**Constraints:**\n- `1 <= capacity <= 3000`\n- `0 <= key <= 10^4`\n- `0 <= value <= 10^5`\n- Keys that do not exist must return `-1` on `get`.\n- Overwriting an existing key must update its value and recency without increasing cache size.",
    interviewerPrompt:
      "Probe the candidate on why neither a hash map nor a linked list alone achieves O(1) for both `get` and `put`. Watch closely for edge cases: overwriting an existing key when the cache is at full capacity (must NOT evict another key), `capacity = 1`, and returning `-1` on cache miss. In Python/JS, accept either a custom doubly linked list + dict/Map or `OrderedDict` / `Map` insertion-order tricks, provided the candidate can explain how the underlying doubly linked list works.",
    reportPrompt:
      "Evaluate whether both `get` and `put` run in O(1) average time, whether missing keys return `-1`, whether overwriting existing keys updates recency without triggering spurious eviction, and whether the candidate understands the doubly linked list + hash map mechanics.",
    followUpProbes: [
      "What happens in `put(key, value)` if `key` is already in the cache and the cache is at full capacity?",
      "Why do we need a *doubly* linked list rather than a singly linked list for O(1) eviction/promotion?",
      "How does `capacity = 1` behave during consecutive `put` and `get` calls?",
      "How would you make this LRU cache thread-safe in a concurrent backend service?",
    ],
    hintsAvailable: true,
    hints: [
      "A hash map gives O(1) lookup by key, but it doesn't track recency order on its own.",
      "Combine a hash map (`key -> node`) with a doubly linked list (with dummy `head` and `tail` sentinel nodes) to move accessed nodes to the front in O(1).",
      "When `put(key, value)` is called for an existing key, update its value and move it to the most-recently-used position without checking for eviction.",
      "Return `-1` when `key` is not present in the map.",
    ],
    reportCovers: [
      "O(1) get and put mechanics",
      "Eviction & recency update edge cases",
      "Capacity = 1, cache miss (-1), and existing key overwrite handling",
    ],
    rubric: [
      "Explains why both hash map and doubly linked list (or ordered map) are needed for O(1)",
      "Returns -1 on cache miss and promotes accessed keys on get()",
      "Handles updating an existing key without exceeding capacity or evicting another key",
      "Handles eviction of the least recently used (tail) node cleanly",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.dsa,
    starterCode: {
      javascript: `class LRUCache {
  /**
   * @param {number} capacity
   */
  constructor(capacity) {
    this.capacity = capacity;
  }

  /**
   * @param {number} key
   * @return {number}
   */
  get(key) {
    // Return value or -1
  }

  /**
   * @param {number} key
   * @param {number} value
   * @return {void}
   */
  put(key, value) {
    // Insert or update key
  }
}
`,
      python: `class LRUCache:
    def __init__(self, capacity: int):
        self.capacity = capacity

    def get(self, key: int) -> int:
        # Return value or -1
        pass

    def put(self, key: int, value: int) -> None:
        # Insert or update key
        pass
`,
    },
    referenceSolution: {
      javascript: `class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.cache = new Map();
  }

  get(key) {
    if (!this.cache.has(key)) return -1;
    const val = this.cache.get(key);
    this.cache.delete(key);
    this.cache.set(key, val);
    return val;
  }

  put(key, value) {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.capacity) {
      const lruKey = this.cache.keys().next().value;
      this.cache.delete(lruKey);
    }
    this.cache.set(key, value);
  }
}`,
      python: `from collections import OrderedDict


class LRUCache:
    def __init__(self, capacity: int):
        self.capacity = capacity
        self.cache = OrderedDict()

    def get(self, key: int) -> int:
        if key not in self.cache:
            return -1
        self.cache.move_to_end(key)
        return self.cache[key]

    def put(self, key: int, value: int) -> None:
        if key in self.cache:
            self.cache.move_to_end(key)
        elif len(self.cache) >= self.capacity:
            self.cache.popitem(last=False)
        self.cache[key] = value`,
    },
    testCases: [
      {
        id: "tc-1",
        label: "Standard eviction sequence",
        inputDescription:
          "capacity=2; put(1,1), put(2,2), get(1), put(3,3), get(2), put(4,4), get(1), get(3), get(4)",
        expectedDescription: "[1, -1, -1, 3, 4]",
        expected: [1, -1, -1, 3, 4],
      },
      {
        id: "tc-2",
        label: "Overwrite existing key at capacity",
        inputDescription: "capacity=2; put(1,10), put(2,20), put(1,15), put(3,30), get(1), get(2)",
        expectedDescription: "[15, -1]",
        expected: [15, -1],
      },
      {
        id: "tc-3",
        label: "Capacity 1 edge case",
        inputDescription: "capacity=1; put(1,1), get(1), put(2,2), get(1), get(2)",
        expectedDescription: "[1, -1, 2]",
        expected: [1, -1, 2],
      },
      {
        id: "tc-4",
        label: "Miss on empty cache",
        inputDescription: "capacity=2; get(42)",
        expectedDescription: "[-1]",
        expected: [-1],
        hidden: true,
      },
    ],
  },
  {
    id: "dsa-merge-intervals",
    title: "Merge Intervals",
    track: "dsa",
    difficulty: "intermediate",
    durationMin: 25,
    supportedModes: ["ai", "peer"],
    skills: ["Sorting", "Intervals", "Arrays"],
    companyStyle: "Product & backend-style",
    nonSpoilerPreview:
      "Given a collection of intervals, merge all overlapping intervals and return the non-overlapping result.",
    prompt:
      "Given an array of `intervals` where `intervals[i] = [start_i, end_i]`, merge all overlapping intervals, and return an array of the non-overlapping intervals that cover all the intervals in the input.\n\n**Examples:**\n- `intervals = [[1,3],[2,6],[8,10],[15,18]]` -> `[[1,6],[8,10],[15,18]]`\n- `intervals = [[1,4],[4,5]]` -> `[[1,5]]` (touching endpoints overlap)\n\n**Constraints:**\n- `1 <= intervals.length <= 10^4`\n- `intervals[i].length == 2`\n- `0 <= start_i <= end_i <= 10^4`",
    interviewerPrompt:
      "Check whether the candidate recognizes that sorting by start time is the key first step. Watch for edge cases: touching endpoints like `[1,4]` and `[4,5]`, completely contained intervals like `[1,10]` and `[2,3]` (must take `max(end)` rather than blindly overwriting), unsorted input, and single-interval input.",
    reportPrompt:
      "Evaluate whether the candidate sorted intervals by start time (O(N log N) time), handled touching and nested intervals using `Math.max` / `max`, and accurately analyzed time and space complexity.",
    followUpProbes: [
      "What happens if one interval is completely contained inside another, such as `[1, 10]` and `[2, 5]`?",
      "Should touching intervals like `[1, 4]` and `[4, 5]` be merged? How does your condition handle that?",
      "What if the intervals arrive in a stream rather than all upfront in an array?",
    ],
    hintsAvailable: true,
    hints: [
      "Sorting the intervals by their start value puts potentially overlapping intervals next to each other.",
      "Compare the current interval's `start` with the last merged interval's `end`.",
      "When two intervals overlap (`current.start <= last.end`), update `last.end = max(last.end, current.end)` rather than simply setting `last.end = current.end`.",
    ],
    reportCovers: [
      "Sorting strategy & overlap condition",
      "Nested & touching interval edge cases",
      "O(N log N) time and sorting space complexity",
    ],
    rubric: [
      "Sorts intervals by start time before merging",
      "Merges touching endpoints (`<=`) and nested intervals (`max(end)`) accurately",
      "States O(N log N) time and O(N) / O(log N) sorting space complexity",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.dsa,
    starterCode: {
      javascript: `/**
 * @param {number[][]} intervals
 * @return {number[][]}
 */
function merge(intervals) {
  // Write your solution here

}
`,
      python: `def merge(intervals):
    # Write your solution here
    pass
`,
    },
    referenceSolution: {
      javascript: `function merge(intervals) {
  if (intervals.length <= 1) return intervals;
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  const merged = [sorted[0].slice()];

  for (let i = 1; i < sorted.length; i++) {
    const [start, end] = sorted[i];
    const last = merged[merged.length - 1];
    if (start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
}`,
      python: `def merge(intervals):
    if len(intervals) <= 1:
        return intervals
    sorted_intervals = sorted(intervals, key=lambda x: x[0])
    merged = [list(sorted_intervals[0])]

    for start, end in sorted_intervals[1:]:
        if start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return merged`,
    },
    testCases: [
      {
        id: "tc-1",
        label: "Overlapping and disjoint intervals",
        inputDescription: "intervals = [[1,3],[2,6],[8,10],[15,18]]",
        expectedDescription: "[[1,6],[8,10],[15,18]]",
        expected: [
          [1, 6],
          [8, 10],
          [15, 18],
        ],
      },
      {
        id: "tc-2",
        label: "Touching endpoints",
        inputDescription: "intervals = [[1,4],[4,5]]",
        expectedDescription: "[[1,5]]",
        expected: [[1, 5]],
      },
      {
        id: "tc-3",
        label: "Unsorted nested intervals",
        inputDescription: "intervals = [[2,3],[1,10],[4,6]]",
        expectedDescription: "[[1,10]]",
        expected: [[1, 10]],
      },
      {
        id: "tc-4",
        label: "Single interval",
        inputDescription: "intervals = [[5,7]]",
        expectedDescription: "[[5,7]]",
        expected: [[5, 7]],
        hidden: true,
      },
    ],
  },
];
