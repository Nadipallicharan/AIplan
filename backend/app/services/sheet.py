"""Small exhaustive reference solvers generate test fixtures at import time."""
from collections import Counter
from itertools import accumulate, combinations, permutations, product, groupby
from math import comb, gcd, isqrt, prod
from functools import lru_cache

def blocks(a):
    return [a[i:j] for i in range(len(a)) for j in range(i+1,len(a)+1)]

def subsets(a):
    return [s for i in range(len(a)+1) for s in combinations(a,i)]

def line(a):
    return " ".join(map(str,a))

def runs(a):
    return [len(list(g)) for _,g in groupby(a)]

def extend(add, bank):
    track = "p"
    count = 12
    def group(topic, fmt, cases, rows):
        nonlocal count
        for level,title,task,hint,solve,*out in rows:
            count += 1
            key = f"{track}{count:02}"
            add(key,title,topic,level,task,hint,solve,cases,fmt,*out)

    arr = "One line of 1 to 100 integers from -100 to 100."
    nums = ["2 -2 3 2 0 1","-3 -1 -2","7","0 0 0","5 -2 5 8 -1 5","1 2 3 4","-2 1 -1 2 -3 3","4 2 2 1 0"]
    seq = "Print space-separated integers."
    word = "One lowercase English word of length 1 to 100."
    words = ["banana","level","a","zzzz","abacdef","racecar","aabbcc","ababa","ababab","cabca"]
    def arrays(topic, rows):
        group(topic, arr, nums, rows)

    arrays("Arrays",[
        (0,"Right leaders","Count entries strictly larger than every entry to their right. Include the last entry.","Scan backwards with a running maximum.",lambda a:sum(x>max(a[i+1:],default=-101) for i,x in enumerate(a))),
        (0,"Stable zero shift","Move all zeros to the end without changing the order of nonzero values.","Keep a write pointer.",lambda a:line(sorted(a,key=lambda x:x==0)),seq),
        (0,"Runner-up score","Return the second largest distinct number or NONE.","Track two distinct maxima.",lambda a:sorted(set(a))[-2] if len(set(a))>1 else "NONE","Print the value or NONE."),
        (1,"Smallest missing positive","Find the smallest positive integer absent from the input using constant extra space.","Place each valid x at index x-1.",lambda a:next(i for i in range(1,len(a)+2) if i not in a)),
        (1,"Product except self","Replace each value with the product of all other values, without division. Empty product is 1. Outputs fit signed 64 bits.","Combine left and right running products.",lambda a:line(prod(a[:i]+a[i+1:]) for i in range(len(a))),seq),
        (1,"Majority vote","Find a value appearing strictly more than half the time, or NONE.","Cancel different pairs then verify the candidate.",lambda a:next((x for x in a if a.count(x)*2>len(a)),"NONE"),"Print the value or NONE."),
        (1,"Longest consecutive set","Find the largest number of consecutive distinct integers present, in any order.","Start only where the preceding number is absent.",lambda a:max(len(b) for b in blocks(sorted(set(a))) if b[-1]-b[0]+1==len(b))),
        (1,"Next arrangement","Print the next lexicographic permutation, wrapping to the smallest if necessary.","Find the last ascent, swap and reverse the suffix.",lambda a:line(min((p for p in permutations(a) if p>tuple(a)),default=sorted(a))),seq),
        (2,"Circular gains","Find the best nonempty circular segment sum using each position at most once.","Check the complement of a minimum segment and handle all-negative input.",lambda a:max(sum(b) for b in blocks(a+a) if len(b)<=len(a))),
    ])
    arrays("Prefix sums",[
        (0,"Balance point","Find the first zero-based index with equal sums strictly to its left and right, or -1.","Subtract the current element from the remaining sum.",lambda a:next((i for i in range(len(a)) if sum(a[:i])==sum(a[i+1:])),-1)),
        (0,"Safe starting balance","Find the smallest nonnegative initial balance so no running total becomes negative.","Use the minimum prefix.",lambda a:max(0,-min(accumulate(a)))),
        (1,"Divisible segments","Count nonempty contiguous ranges whose sum is divisible by three.","Group prefix sums by remainder.",lambda a:sum(sum(b)%3==0 for b in blocks(a))),
        (1,"Fair cuts","Count cuts into two nonempty parts with left sum at least right sum.","Compare twice the prefix with the total.",lambda a:sum(2*x>=sum(a) for x in list(accumulate(a))[:-1])),
        (1,"Longest neutral range","Return the longest zero-sum contiguous length, or zero.","Remember the first index of each prefix sum.",lambda a:max([0]+[len(b) for b in blocks(a) if sum(b)==0])),
        (1,"Target three","Count contiguous nonempty segments summing to three.","Look up prefix minus three.",lambda a:sum(sum(b)==3 for b in blocks(a))),
        (1,"Equal parity span","Find the longest contiguous span containing equal counts of odd and even numbers, or zero.","Encode parity as +1 and -1.",lambda a:max([0]+[len(b) for b in blocks(a) if not sum(1 if x%2 else -1 for x in b)])),
        (2,"Shortest gain","Return the shortest nonempty segment length with sum at least four, or -1. Values may be negative.","Use an increasing deque of prefix indices.",lambda a:min((len(b) for b in blocks(a) if sum(b)>=4),default=-1)),
        (2,"Three equal partitions","Count ways to cut into three nonempty consecutive parts of equal sum.","Count earlier one-third prefixes before each two-thirds boundary.",lambda a:sum(sum(a[:i])==sum(a[i:j])==sum(a[j:]) for i,j in combinations(range(1,len(a)),2))),
    ])
    group("Strings",word,words,[
        (0,"Compress runs","Encode consecutive identical letters as letter then count, including singletons.","Flush the last run too.",lambda s:"".join(c+str(len(list(g))) for c,g in groupby(s)),"Print the encoded string."),
        (0,"Unique in order","Remove repeated letters retaining only first occurrences.","Maintain a seen set.",lambda s:"".join(dict.fromkeys(s)),"Print the resulting word."),
        (0,"Palindrome budget","Find the minimum deletions so the remaining letters can be rearranged into a palindrome.","Only one count may stay odd.",lambda s:max(0,sum(n%2 for n in Counter(s).values())-1)),
        (1,"Longest border","Find the length of the longest proper prefix also occurring as a suffix. Overlap is allowed.","Use a prefix function.",lambda s:max([0]+[i for i in range(1,len(s)) if s[:i]==s[-i:]])),
        (1,"Repeating tile","Return the shortest block length that tiles the entire word by repetition.","Check divisors of the length.",lambda s:next(i for i in range(1,len(s)+1) if s[:i]*(len(s)//i)==s)),
        (1,"Mirror centers","Count palindromic substrings by position.","Expand around odd and even centers.",lambda s:sum(b==b[::-1] for b in blocks(s))),
        (1,"Rotation minimum","Find the lexicographically smallest cyclic rotation.","Every rotation is a window of the doubled word.",lambda s:min(s[i:]+s[:i] for i in range(len(s))),"Print one word."),
        (2,"Distinct fragments","Count distinct nonempty substrings.","Insert suffixes into a trie and count new nodes.",lambda s:len(set(blocks(s)))),
        (2,"Front palindrome","Find the minimum letters to prepend to create a palindrome.","Keep the longest palindromic prefix.",lambda s:len(s)-max(i for i in range(1,len(s)+1) if s[:i]==s[:i][::-1])),
    ])
    arrays("Two pointers",[
        (0,"Opposite pairs","Count index pairs i < j summing to zero.","Sort and group equal ends.",lambda a:sum(x+y==0 for x,y in combinations(a,2))),
        (0,"Sorted squares","Square each value and print in increasing order with repeats.","Sort first and compare absolute extremes.",lambda a:line(sorted(x*x for x in a)),seq),
        (1,"Closest pair sum","Return the smallest absolute sum of two distinct positions, or -1 for a singleton.","Move the end that brings the sum toward zero.",lambda a:min((abs(x+y) for x,y in combinations(a,2)),default=-1)),
        (1,"Zero triples","Count distinct unordered value triples summing to zero using distinct positions.","Sort, fix one element and skip duplicate pairs.",lambda a:len({t for t in combinations(sorted(a),3) if sum(t)==0})),
        (1,"Triangle factory","Count index triples that form a positive-area triangle with their values as lengths.","Sort and fix the longest side.",lambda a:sum(x+y>z for x,y,z in combinations(sorted(a),3))),
        (1,"Gap of two","Count distinct unordered value pairs differing by exactly two.","Skip equal runs.",lambda a:sum(x+2 in a for x in set(a))),
        (1,"Maximum distance","Find maximum j-i where i <= j and a[i] <= a[j].","Compare prefix minima with suffix maxima.",lambda a:max(j-i for i,x in enumerate(a) for j,y in enumerate(a) if x<=y)),
        (2,"Four-way cancellation","Count quadruples of indices i<j<k<l whose values sum to zero.","Store pair sums ending before k.",lambda a:sum(sum(t)==0 for t in combinations(a,4))),
        (2,"Dominant pairs","Count pairs i<j where a[i] > 2*a[j]. Aim for O(n log n).","Count cross pairs before merging sorted halves.",lambda a:sum(x>2*y for x,y in combinations(a,2))),
    ])
    group("Sliding window",word,words,[
        (0,"Longest run","Find the longest contiguous run of a single letter.","Reset at a change.",lambda s:max(runs(s))),
        (0,"Peak vowel load","Find the maximum vowels (aeiou) in a window of size min(3,n).","Update for leaving and entering letters.",lambda s:max(sum(c in "aeiou" for c in b) for b in blocks(s) if len(b)<=3)),
        (1,"Two-letter stretch","Find the longest substring using at most two distinct letters.","Shrink until only two counts remain.",lambda s:max(len(b) for b in blocks(s) if len(set(b))<=2)),
        (1,"Exactly two kinds","Count substrings by position containing exactly two distinct letters.","Subtract at-most-one from at-most-two.",lambda s:sum(len(set(b))==2 for b in blocks(s))),
        (1,"Cover the alphabet used","Find the shortest substring containing all distinct letters present in the word.","Shrink while every required count remains positive.",lambda s:min(len(b) for b in blocks(s) if set(b)==set(s))),
        (1,"Anagram scan","Count windows that are permutations of aba.","Compare three-letter frequencies.",lambda s:sum(sorted(b)==list("aab") for b in blocks(s))),
        (1,"Single replacement","Find the longest substring made uniform by changing at most one character.","Track length minus highest frequency.",lambda s:max(len(b) for b in blocks(s) if len(b)-max(Counter(b).values())<=1)),
        (2,"Repeat at least twice","Find the longest substring in which every present letter occurs at least twice, or zero.","Split around letters occurring only once.",lambda s:max([0]+[len(b) for b in blocks(s) if min(Counter(b).values())>=2])),
        (2,"Complete windows","Count substrings by position containing a, b and c at least once each.","Track the last index of each required letter.",lambda s:sum(set("abc")<=set(b) for b in blocks(s))),
    ])
    pos = ["2 1 5 6 2 3","3 0 1 3","0","1 1 1","4 3 2 1","0 2 0 4 1","1 2 3 4","8 0 0 0 0"]
    natural = "One line of 1 to 100 integers from 0 to 100."
    group("Stacks and queues",natural,pos,[
        (0,"Next higher value","For each position print the first strictly larger value to the right or -1.","Resolve pending smaller entries with a stack.",lambda a:line(next((y for y in a[i+1:] if y>x),-1) for i,x in enumerate(a)),seq),
        (0,"Previous smaller index","Print nearest strictly smaller zero-based index on the left for each element or -1.","Pop greater or equal values.",lambda a:line(max([j for j in range(i) if a[j]<x],default=-1) for i,x in enumerate(a)),seq),
        (1,"Price spans","For each day print the length of the longest suffix ending there with prices no higher than that day.","Find the last greater price.",lambda a:line(i-max([j for j in range(i) if a[j]>x],default=-1) for i,x in enumerate(a)),seq),
        (1,"Circular next peak","Find the first strictly larger value moving right with wraparound, or -1, for each entry.","Traverse twice.",lambda a:line(next((y for y in a[i+1:]+a[:i] if y>x),-1) for i,x in enumerate(a)),seq),
        (1,"Rolling maximum","Print maxima of consecutive windows of length min(3,n).","Keep candidate indices in decreasing value order.",lambda a:line(max(a[i:i+3]) for i in range(max(1,len(a)-2))),seq),
        (1,"Queue turns","Each person needs the given number of tickets. Serve one per turn and requeue unfinished people. How many tickets are sold until person zero finishes? Skip zeros.","Others get at most the first demand minus one.",lambda a:a[0]+sum(min(x,max(0,a[0]-1)) for x in a[1:])),
        (2,"Largest histogram rectangle","Find the largest rectangle under adjacent unit-width bars.","Find smaller boundaries for each bar.",lambda a:max(min(b)*len(b) for b in blocks(a))),
        (2,"Sum of range minima","Sum the minimum of every nonempty contiguous segment.","Count each minimum once with asymmetric tie rules.",lambda a:sum(map(min,blocks(a)))),
        (2,"Range spread total","Sum max minus min over all contiguous nonempty ranges.","Compute separate contributions of maxima and minima.",lambda a:sum(max(b)-min(b) for b in blocks(a))),
    ])
    group("Binary search",natural,pos,[
        (0,"Median threshold","Find the least integer with at least half the values at or below it.","Use the lower median.",lambda a:sorted(a)[(len(a)-1)//2]),
        (0,"Citation index","Find largest h such that at least h entries are at least h.","Check a monotone predicate.",lambda a:max(h for h in range(len(a)+1) if sum(x>=h for x in a)>=h)),
        (1,"Two painters","Split into at most two consecutive nonempty groups minimizing the maximum sum. Return that sum.","Test a proposed workload greedily.",lambda a:min(max(sum(a[:i]),sum(a[i:])) for i in range(1,len(a)+1))),
        (1,"Reading speed","Each book of x pages takes ceil(x/speed) hours. Find the least positive integer speed to finish in n+2 hours.","Round each book separately.",lambda a:next(k for k in range(1,101) if sum((x+k-1)//k for x in a)<=len(a)+2)),
        (1,"Third missing seat","Find the third missing positive integer in the set.","Count missing values through a midpoint.",lambda a:[i for i in range(1,104) if i not in a][2]),
        (1,"Router spacing","Choose three distinct positions by index maximizing minimum absolute coordinate difference. Return -1 if impossible.","Sort and greedily place at a candidate distance.",lambda a:max((min(y-x,z-y) for x,y,z in combinations(sorted(a),3)),default=-1)),
        (1,"Wood cutter","Find highest nonnegative integer cut height yielding at least three units total above the cut, or -1.","Yield decreases with height.",lambda a:max((h for h in range(101) if sum(max(0,x-h) for x in a)>=3),default=-1)),
        (2,"Median pair gap","Return the lower median of absolute differences over all index pairs or -1 if none.","Count pairs within a guessed gap with two pointers.",lambda a:sorted(abs(x-y) for x,y in combinations(a,2))[(comb(len(a),2)-1)//2] if len(a)>1 else -1),
        (2,"Production deadline","Parallel machines take x+1 minutes per item each. Find earliest minute with at least ten items total.","Sum whole completed cycles.",lambda a:next(t for t in range(1011) if sum(t//(x+1) for x in a)>=10)),
    ])
    group("Bit manipulation",natural,pos,[
        (0,"Parity mask","Print the bitwise XOR of all entries.","Equal pairs cancel.",lambda a:xor(a)),
        (0,"Total set bits","Count all one bits across input values.","Clear the lowest set bit repeatedly.",lambda a:sum(x.bit_count() for x in a)),
        (1,"Largest pair XOR","Find maximum XOR over distinct positions, or zero when absent.","Prefer opposite bits from the highest bit.",lambda a:max((x^y for x,y in combinations(a,2)),default=0)),
        (1,"Bit disagreement","Sum Hamming distances over unordered index pairs.","For each bit multiply ones by zeros.",lambda a:sum((x^y).bit_count() for x,y in combinations(a,2))),
        (1,"Make all equal","Find minimum individual bit flips to make every number equal.","Choose majority separately per bit.",lambda a:min(sum((x^k).bit_count() for x in a) for k in range(128))),
        (1,"Zero XOR blocks","Count nonempty contiguous segments with XOR zero.","Match equal prefix XORs.",lambda a:sum(xor(b)==0 for b in blocks(a))),
        (1,"Disjoint bits","Find maximum sum of two distinct positions with bitwise AND zero or -1.","Store values by mask.",lambda a:max((x+y for x,y in combinations(a,2) if not x&y),default=-1)),
        (2,"Distinct segment ORs","Count different bitwise OR results of nonempty contiguous segments.","Extend the set ending one step earlier.",lambda a:len({reduce(or_,b) for b in blocks(a)})),
        (2,"Best subset XOR","Find maximum XOR of any subset including empty.","Build an independent basis by leading bit.",lambda a:max(map(xor,subsets(a)))),
    ])
    group("Greedy",natural,pos,[
        (0,"Shortest jobs first","All jobs arrive together. Find minimum total waiting time on one machine.","Short jobs should finish first.",lambda a:sum(list(accumulate(sorted(a)))[:-1])),
        (0,"Equalize values","Find minimum unit increments or decrements to make all values identical.","Select a median.",lambda a:min(sum(abs(x-y) for x in a) for y in a)),
        (1,"Last reachable index","Start at zero. Each value gives maximum forward jump. Return largest reachable index.","Maintain a frontier.",lambda a:max(reach(a))),
        (1,"Fewest jumps","Return minimum jumps from index zero to the last index or -1. Values are maximum forward distances.","Expand the reachable range one layer at a time.",lambda a:reach(a).get(len(a)-1,-1)),
        (1,"Reward allocation","Give everyone at least one token. Higher scores than an immediate neighbor need more tokens than that neighbor. Minimize total.","Combine left and right increasing streaks.",lambda a:sum(max(streak(a,i),streak(a[::-1],len(a)-1-i)) for i in range(len(a)))),
        (1,"Strictly uphill","Count minimum unit increments to make the sequence strictly increasing.","Keep each new value just above the previous.",lambda a:sum(max(a[j]+i-j for j in range(i+1))-x for i,x in enumerate(a))),
        (1,"Smallest unattainable sum","Find the smallest positive sum impossible using each position at most once.","Grow a continuous range with sorted weights.",lambda a:next(x for x in range(1,sum(a)+2) if x not in set(map(sum,subsets(a))))),
        (2,"Minimum concatenation","Reorder decimal representations to get the lexicographically smallest concatenation. Preserve all zeros.","Compare xy and yx.",lambda a:min("".join(map(str,p)) for p in permutations(a)),"Print a digit string."),
        (2,"Wiggle length","Return the longest subsequence length with alternating signs of consecutive differences. Zero differences disallowed.","Keep turning points.",lambda a:max(len(t) for t in subsets(a) if len(t)==1 or len(t)>1 and t[0]!=t[1] and all((x-y)*(y-z)<0 for x,y,z in zip(t,t[1:],t[2:])))),
    ])
    group("Dynamic programming",natural,pos,[
        (1,"Nonadjacent loot","Maximize sum without choosing neighboring positions.","Skip or take each item.",lambda a:max(sum(a[i] for i in t) for t in subsets(range(len(a))) if all(y>x+1 for x,y in zip(t,t[1:])))),
        (1,"Stone path","Start at the first height and reach the last with steps of one or two indices. Minimize sum of absolute height changes.","Check both possible previous stones.",lambda a:cost(tuple(a))),
        (1,"Equal split","Can all entries be partitioned into two equal-sum groups? Empty allowed. Return 1 for yes and 0 otherwise.","Target half the total.",lambda a:int(any(sum(t)*2==sum(a) for t in subsets(a)))),
        (1,"Subset target","Count index subsets summing to five.","Update counts backwards including zeros.",lambda a:sum(sum(t)==5 for t in subsets(a))),
        (1,"Coin change","Find fewest coins totaling seven with unlimited reuse of positive entries or -1 if impossible. Ignore zeros.","Work up from amount zero.",lambda a:coins(tuple(a),7)),
        (1,"Maximum product segment","Find largest product of a nonempty contiguous segment. Outputs fit signed 64 bits.","Restart after zeros.",lambda a:max(map(prod,blocks(a)))),
        (2,"Increasing chain count","Count longest strictly increasing subsequences by index.","Keep both best length and number of ways ending at each index.",lambda a:longest_count(a)),
        (2,"Burst rewards","Remove entries one by one earning value times immediate remaining neighbors at each removal. Missing neighbors equal one. Maximize total.","Pick the last removal in each interval.",lambda a:burst(tuple(a))),
        (2,"Balanced piles","Distribute all values between two piles to minimize absolute difference of sums.","Find a reachable sum closest to half.",lambda a:min(abs(sum(a)-2*sum(t)) for t in subsets(a))),
    ])
    matrices=["3\n1 1 0\n0 1 0\n1 0 1","2\n0 1\n1 0","1\n1","1\n0","2\n1 1\n1 1","3\n1 0 1\n1 1 1\n0 1 1","3\n0 0 0\n0 0 0\n0 0 0"]
    def matrix(s):
        return [list(map(int,r.split())) for r in s.splitlines()[1:]]
    def grids(topic,rows):
        group(topic,"First line n (1 to 20), then n rows of n space-separated binary digits.",matrices,
              [(d,t,p,h,lambda s,f=f:f(matrix(s)),*out) for d,t,p,h,f,*out in rows])
    grids("Matrix paths",[
        (0,"Diagonal union","Count ones on either diagonal, counting the center once.","Test both index conditions together.",lambda a:sum(i==j or i+j==len(a)-1 for i,j in cells(a))),
        (0,"Busiest row","Return first zero-based row index having the most ones.","Keep the first maximum.",lambda a:max(range(len(a)),key=lambda i:sum(a[i]))),
        (1,"Spiral walk","Read all cells clockwise inward starting at top left going right.","Shrink four boundaries.",lambda a:line(spiral(a)),seq),
        (1,"Island perimeter","Find total exposed unit edges of ones including holes and outer edges.","Subtract one per adjacent occupied neighbor.",lambda a:sum(4-len(neighbors(x)&cells(a)) for x in cells(a))),
        (1,"Solid squares","Count square submatrices containing only ones.","Extend from three neighboring squares.",lambda a:sum(all(a[x][y] for x in range(i,i+k) for y in range(j,j+k)) for i,j in cells(a) for k in range(1,len(a)-max(i,j)+1))),
        (1,"Safe routes","Count paths of ones from top left to bottom right moving right or down.","Add ways from top and left.",lambda a:paths(a,0,0)),
        (1,"Cheapest crossing","Find minimum sum on a top-left to bottom-right path moving right or down, endpoints included.","Take cheaper predecessor.",lambda a:paths(a,0,0,True)),
        (2,"All-one rectangle","Find maximum area of an axis-aligned rectangle of ones, or zero.","Treat each row as the base of a histogram.",lambda a:max([0]+[len(r)*len(c) for r in blocks(range(len(a))) for c in blocks(range(len(a))) if all(a[i][j] for i in r for j in c)])),
        (2,"Balanced submatrices","Count rectangular regions with equal zeros and ones.","Collapse each row pair to signed column sums.",lambda a:sum(2*sum(a[i][j] for i in r for j in c)==len(r)*len(c) for r in blocks(range(len(a))) for c in blocks(range(len(a))))),
    ])
    graphs=["5 4\n0 1\n0 2\n2 3\n3 4","4 3\n0 1\n1 2\n0 2","1 0","3 0","4 4\n0 1\n1 2\n2 3\n3 0","5 5\n0 1\n1 2\n2 0\n2 3\n3 4","6 3\n0 1\n2 3\n4 5","4 5\n0 1\n0 2\n1 2\n1 3\n2 3"]
    group("Graphs","First line n m (1 to 12 vertices, m edges), then m undirected edges u v. Vertices numbered 0 to n-1. No loops or repeated edges.",graphs,[
        (0,"Hub degree","Find the largest vertex degree.","Increment both endpoints.",lambda s:max(map(len,graph(s).values()))),
        (0,"Unreachable vertices","Count vertices unreachable from vertex zero.","Mark visited vertices.",lambda s:len(graph(s))-len(dist(graph(s),0))),
        (1,"Island networks","Count connected components including isolated vertices.","Start a search from each unseen vertex.",lambda s:components(graph(s))),
        (1,"Fewest hops","Return shortest distance from zero to n-1 or -1.","Explore by layers.",lambda s:dist(graph(s),0).get(len(graph(s))-1,-1)),
        (1,"Redundant wires","Find maximum edges removable without increasing component count.","Keep one spanning tree per component.",lambda s:len(s.splitlines())-1-len(graph(s))+components(graph(s))),
        (1,"Two teams","Return 1 if adjacent vertices can always be on opposite teams in a two-team assignment, otherwise 0.","Color every component by alternating levels.",lambda s:int(all(all(d[v]%2!=d[u]%2 for u in d for v in graph(s)[u]) for d in [dist(graph(s),x) for x in graph(s)]))),
        (2,"Bridge count","Count edges whose removal increases the number of components.","Use discovery times and low links.",lambda s:critical(graph(s),False)),
        (2,"Cut vertices","Count vertices whose removal with incident edges increases component count.","Check DFS root separately.",lambda s:critical(graph(s),True)),
        (2,"Color budget","Find the minimum colors needed so adjacent vertices have different colors.","Backtrack with increasing color limits.",lambda s:colors(graph(s))),
    ])
    track,count="c",12
    group("Loops","One nonnegative integer n up to 9999.",["153","28","0","1","121","9474","12","6","1000"],[
        (0,"Reverse digits","Reverse decimal digits dropping leading zeros.","Extract digits modulo ten.",lambda s:int(s[::-1])),
        (1,"Armstrong check","Return 1 if n equals the sum of its digits raised to its digit count, else 0.","Count digits before accumulating.",lambda s:int(sum(int(c)**len(s) for c in s)==int(s))),
        (1,"Perfect number","Return 1 if positive n equals the sum of its proper positive divisors, else 0.","Exclude n itself.",lambda s:int(int(s)>0 and sum(x for x in range(1,int(s)) if int(s)%x==0)==int(s))),
        (1,"Binary conversion","Print the binary representation without leading zeros except for zero itself.","Collect remainders and reverse.",lambda s:bin(int(s))[2:],"Print one binary string."),
    ])
    arrays("Arrays",[
        (0,"Linear search","Return first zero-based index of 2 or -1.","Stop on the first match.",lambda a:a.index(2) if 2 in a else -1),
        (1,"Frequency table","For each distinct value in ascending order print value then frequency.","Sort or use a map.",lambda a:"\n".join(f"{x} {n}" for x,n in sorted(Counter(a).items())),"Print two integers per line."),
        (1,"Array reversal","Reverse the array in place and print it.","Swap ends and move inward.",lambda a:line(a[::-1]),seq),
        (2,"Merge sorted halves","Split at floor(n/2), sort each half descending, then merge in descending order.","Use two read pointers and append leftovers.",lambda a:line(sorted(a,reverse=True)),seq),
    ])
    group("Recursion","One integer n from 0 to 12.",["4","7","0","1","10","12"],[
        (1,"Recursive digit power","Find 2 raised to n using recursion.","Start from 2 to power zero.",lambda s:2**int(s)),
        (2,"Tower of Hanoi","Compute minimum single-disk moves to transfer n disks between two of three rods, never placing larger on smaller.","Move n-1 twice.",lambda s:2**int(s)-1),
        (2,"Pascal row","Print row n of Pascal's triangle starting with row zero.","Each interior term adds two parents.",lambda s:line(comb(int(s),k) for k in range(int(s)+1)),seq),
    ])
    grids("Matrices",[
        (1,"Matrix trace","Find sum along the main diagonal.","Match row and column indices.",lambda a:sum(i==j for i,j in cells(a))),
        (1,"Symmetric matrix","Print 1 if the matrix equals its transpose, else 0.","Compare mirrored cells.",lambda a:int(all(a[j][i] for i,j in cells(a)))),
        (2,"Matrix square","Multiply the matrix by itself using ordinary integer multiplication.","Take row-column dot products.",lambda a:"\n".join(line(sum(x*y for x,y in zip(r,c)) for c in zip(*a)) for r in a),"Print rows with space-separated entries."),
        (2,"Clockwise rotation","Rotate the matrix clockwise by 90 degrees.","Transpose then reverse each row.",lambda a:"\n".join(line(c) for c in zip(*a[::-1])),"Print rows with space-separated entries."),
    ])
    group("Strings",word,words,[
        (0,"Uppercase conversion","Convert every lowercase letter to uppercase.","Use the offset between cases.",lambda s:s.upper(),"Print the converted word."),
        (1,"Most frequent letter","Print the most common letter, breaking ties alphabetically.","Scan the frequency table in order.",lambda s:min(s,key=lambda c:(-s.count(c),c)),"Print one letter."),
        (2,"Recursive subsequences","Count distinct nonempty subsequences, preserving order but allowing gaps. Return modulo 1000000007.","Subtract duplicates introduced by the previous occurrence.",lambda s:len(set(subsets(s)))-1),
    ])
    for i in [4,5,6,7,9,10,11,14,15,18,21,22,25,26,30]:
        bank[f"lab-c{i:02}"]["important"]=True


from functools import reduce
from operator import or_, xor as bitxor

def xor(a):
    return reduce(bitxor,a,0)

def reach(a):
    d={0:0}
    for i,v in enumerate(a):
        if i in d:
            for j in range(i+1,min(i+v+1,len(a))):
                d.setdefault(j,d[i]+1)
    return d

def streak(a,i):
    return 1+streak(a,i-1) if i and a[i]>a[i-1] else 1

def cost(a):
    return 0 if len(a)==1 else min(cost(a[:-k])+abs(a[-1]-a[-1-k]) for k in (1,2) if k<len(a))

@lru_cache(None)
def coins(a,n):
    if not n:
        return 0
    return min((v+1 for x in a if 0<x<=n for v in [coins(a,n-x)] if v>=0),default=-1)

def longest_count(a):
    lengths=Counter(len(t) for t in subsets(a) if all(x<y for x,y in zip(t,t[1:])))
    return lengths[max(lengths)]

@lru_cache(None)
def burst(a):
    b=(1,)+a+(1,)
    return max((prod(b[i:i+3])+burst(a[:i]+a[i+1:]) for i in range(len(a))),default=0)

def cells(a):
    return {(i,j) for i,r in enumerate(a) for j,x in enumerate(r) if x}

def neighbors(x):
    i,j=x
    return {(i+1,j),(i-1,j),(i,j+1),(i,j-1)}

def spiral(a):
    return list(a[0])+spiral(list(zip(*a[1:]))[::-1]) if a else []

def paths(a,i,j,minimum=False):
    if i==j==len(a)-1:
        return a[i][j]
    steps=[paths(a,x,y,minimum) for x,y in [(i+1,j),(i,j+1)] if max(x,y)<len(a)]
    return min(steps)+a[i][j] if minimum else a[i][j]*sum(steps)

def graph(s):
    n,*_=s.split()
    g={i:set() for i in range(int(n))}
    for edge in s.splitlines()[1:]:
        x,y=map(int,edge.split())
        g[x].add(y)
        g[y].add(x)
    return g

def dist(g,x):
    q=[x]
    d={x:0}
    for u in q:
        for v in g[u]:
            if v not in d:
                d[v]=d[u]+1
                q.append(v)
    return d

def components(g):
    return len({min(dist(g,u)) for u in g})

def critical(g,vertex):
    total=0
    for u in g:
        for v in ([u] if vertex else [v for v in g[u] if v>u]):
            h={i:set(row) for i,row in g.items()}
            if vertex:
                del h[u]
                for row in h.values():
                    row.discard(u)
            else:
                h[u].remove(v)
                h[v].remove(u)
            total+=components(h)>components(g)
    return total

def colors(g):
    return next(k for k in range(1,len(g)+1) if any(all(c[u]!=c[v] for u in g for v in g[u]) for c in product(range(k),repeat=len(g))))

