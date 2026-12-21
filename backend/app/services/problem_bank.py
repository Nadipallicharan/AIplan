from .sheet import extend
"""Original programming exercises. Reference answers and private inputs stay server-side."""
from collections import Counter
from math import factorial, gcd
from itertools import accumulate

BANK = {}
ARRAY = "One line of 1 to 1000 space-separated integers from -10000 to 10000."
WORD = "One nonempty lowercase English word of up to 1000 letters."
NUMBERS = ["3 1 3 4 2", "-3 -1 -2", "7", "0 0 0", "5 -2 5 8 -1 5", "1 2 3 4"]
WORDS = ["banana", "level", "a", "zzzz", "abacdef", "racecar"]


def add(key, title, unit, level, task, hint, solve, inputs=NUMBERS, fmt=ARRAY, output="Print one integer."):
    cases = [{"input": s, "expected_output": str(solve(list(map(int,s.split())) if fmt.startswith("One line of") else s))} for s in inputs]
    track = "placement" if key.startswith("p") else "college"
    BANK["lab-"+key] = dict(id="lab-"+key, track=track, title=title, topic=unit,
        difficulty=["Easy","Medium","Hard"][level], minutes=[10,20,35][level],
        marks=[2,5,10][level] if track=="college" else None, description=task,
        hint=hint,input_format=fmt,output_format=output,
        examples=[dict(input=c["input"],output=c["expected_output"]) for c in cases[:2]],
        hidden_test_cases=cases[2:])


def best_window(a):
    current=best=a[0]
    for n in a[1:]:
        current=max(n,current+n)
        best=max(best,current)
    return best


def distinct(s):
    last={}
    left=best=0
    for i,c in enumerate(s):
        left=max(left,last.get(c,-1)+1)
        best=max(best,i-left+1)
        last[c]=i
    return best


def increasing(a):
    lengths=[]
    for i,n in enumerate(a):
        lengths.append(1+max((lengths[j] for j in range(i) if a[j]<n),default=0))
    return max(lengths)


def brackets(s):
    stack=[]
    for c in s:
        if c in "([{":
            stack.append(c)
        elif not stack or stack.pop()!={")":"(","]":"[","}":"{"}[c]:
            return "NO"
    return "NO" if stack else "YES"


def zero_ranges(a):
    counts=Counter(accumulate([0]+a))
    return sum(n*(n-1)//2 for n in counts.values())


add("p01","Best resale gain","Arrays",0,"Prices arrive in order. Buy once and sell on a later day. Return the largest profit, or 0 if no trade earns money.","Track the cheapest earlier price.",lambda a:max(n-min(a[:i+1]) for i,n in enumerate(a)))
add("p02","Matching badges","Hash maps",0,"Count index pairs i < j whose badge numbers are equal.","Each new badge forms a pair with every earlier copy.",lambda a:sum(n*(n-1)//2 for n in Counter(a).values()))
add("p03","First solo letter","Strings",0,"Find the zero-based index of the first character appearing once. Return -1 if none exists.","Count first, then scan in original order.",lambda s:next((i for i,c in enumerate(s) if s.count(c)==1),-1),WORDS,WORD)
add("p04","Peak earnings interval","Dynamic programming",1,"Find the largest sum of a nonempty contiguous block of daily gains or losses.","At each position choose between starting fresh and extending the previous block.",best_window)
add("p05","Longest clean signal","Sliding window",1,"Find the longest contiguous substring with no repeated letter. Report its length.","Store the last index of each letter and move the left boundary forward.",distinct,WORDS,WORD)
add("p06","Balanced ledger","Prefix sums",1,"Count nonempty contiguous ranges whose sum is zero.","Equal prefix sums enclose a zero-sum range. Include the empty prefix.",zero_ranges,NUMBERS+["1 -1 2 -2 0"])
add("p07","Container validation","Stacks",1,"Check whether every closing bracket matches the latest unmatched opening bracket and all pairs close.","The last opened container must close first.",brackets,["([])","([)]","[","}","{}[]()","{[()]}"],"One string of 1 to 1000 brackets from ()[]{}.","Print YES or NO.")
add("p08","Search a score band","Binary search",1,"Find the first zero-based position where the target can be inserted in a sorted list without changing its order. Aim for logarithmic time.","Keep the first candidate greater than or equal to the target.",lambda s:sum(n<int(s.split()[0]) for n in map(int,s.split()[1:])),["3\n1 3 3 5","7\n2 4","0\n0","-5\n-2 4","9\n1 2 9","6\n3 5 7"],"First line target. Second line 1 to 10000 sorted integers in ascending order, duplicates allowed.")
add("p09","Longest promotion chain","Dynamic programming",2,"Find the maximum length of a strictly increasing subsequence. Skipping elements is allowed. Aim for O(n log n).","Maintain the smallest possible tail for each length and use binary search.",increasing)
add("p10","Skyline reservoir","Two pointers",2,"Each nonnegative height describes a unit-width wall. How many units of water remain between the walls after rain?","Compare the highest wall on either side and subtract the current height.",lambda a:sum(min(max(a[:i+1]),max(a[i:]))-x for i,x in enumerate(a)),["3 0 1 3","1 2 3","0","4 0 0 4","2 1 0 2 0 3","5 4 3 2 1"],ARRAY.replace("-10000","0"))
add("p11","Inversion audit","Sorting",2,"Count pairs i < j where the earlier value is strictly greater. Aim for O(n log n).","While merging sorted halves, count the left elements skipped by a smaller right element.",lambda a:sum(n>x for i,n in enumerate(a) for x in a[i+1:]))
def merge(a):
    cost=0
    while len(a)>1:
        a.sort()
        size=a.pop(0)+a.pop(0)
        cost+=size
        a.append(size)
    return cost


add("p12","Cheapest merge","Greedy",1,"Joining two files costs their combined size. Replace them with the merged file. Minimize total cost to end with one file.","Combine the two smallest files at each step.",lambda a:merge(a),["1 2 3","2 2","1","5 5 5","8 1 2 1","9 3 3 3"],ARRAY.replace("-10000","1"))

def fib(n):
    a,b=0,1
    for _ in range(n):
        a,b=b,a+b
    return a


def saddle(a):
    for i,x in enumerate(a):
        if x<=a[i^1] and x>=a[i^2]:
            return x
    return "NONE"


DIGITS=["1203","100","0","7","99999","10101"]
INTEGER="One integer from 0 to 99999."
YES="Print YES or NO."
LIST="Print the values separated by single spaces."
add("c01","Leap year check","Conditionals",0,"Decide if the year is a Gregorian leap year.","Centuries require divisibility by 400.",lambda s:"YES" if int(s)%400==0 or int(s)%4==0 and int(s)%100!=0 else "NO",["2024","1900","2000","2100","2023","1996"],"One year from 1 to 9999.",YES)
add("c02","Digit total","Loops",0,"Calculate the sum of all decimal digits.","Use remainder by 10 to extract the last digit.",lambda s:sum(map(int,s)),DIGITS,INTEGER)
add("c03","Count vowels","Strings",0,"Count occurrences of a, e, i, o and u.","Check each character against a set of vowels.",lambda s:sum(c in "aeiou" for c in s),WORDS,WORD)
add("c04","Mirror word","Strings",0,"Determine if the word reads the same in both directions.","Compare opposite ends and move inward.",lambda s:"YES" if s==s[::-1] else "NO",WORDS,WORD,YES)
add("c05","Factorial by recursion","Recursion",1,"Compute n factorial using a recursive function. Include a base case for zero.","The product of no factors is 1.",lambda s:factorial(int(s)),["5","3","0","1","12","8"],"One integer n from 0 to 12.")
add("c06","Prime number test","Functions",1,"Write a function that decides whether n is prime.","Values below two are not prime. Test divisors up to the square root.",lambda s:"YES" if int(s)>1 and all(int(s)%k for k in range(2,int(int(s)**.5)+1)) else "NO",["17","25","1","2","0","97","121"],INTEGER,YES)
add("c07","Greatest common divisor","Functions",1,"Find the greatest common divisor of two integers using Euclid’s algorithm.","Replace the larger value with its remainder until one value is zero.",lambda s:gcd(*map(int,s.split())),["12 18","7 5","9 9","1 45","100 25","27 81"],"Two positive integers up to 10000.")
add("c08","Rotate a row","Arrays",1,"Move the last value to the front and shift all others right by one position.","Save the last value before shifting.",lambda a:" ".join(map(str,a[-1:]+a[:-1])),NUMBERS,ARRAY,LIST)
add("c09","Ascending selection sort","Sorting",1,"Implement selection sort and print the sorted list.","Select the minimum of the unsorted part on each pass.",lambda a:" ".join(map(str,sorted(a))),NUMBERS,ARRAY,LIST)
add("c10","Transpose a rectangular matrix","Matrices",2,"Print the transpose of a matrix, exchanging rows and columns.","Traverse one column at a time.",lambda s:"\n".join(" ".join(row) for row in zip(*(line.split() for line in s.splitlines()[1:]))),["2 3\n1 2 3\n4 5 6","1 2\n8 9","1 1\n0","3 1\n1\n2\n3","2 2\n-1 3\n0 1","2 3\n0 1 2\n3 4 5"],"First line rows and columns (1 to 20 each). Each following line contains one row of integers.","Print one row per line with spaces between values.")
add("c11","Recursive sequence","Recursion",2,"Compute the nth Fibonacci number with F(0)=0 and F(1)=1. Use recursion with memoization.","Cache previously calculated terms.",lambda s:fib(int(s)),["7","10","0","1","25","40"],"One integer n from 0 to 40.")
add("c12","Saddle value","Matrices",2,"Find a value that is smallest in its row and largest in its column. Print NONE if absent.","Find each row minimum and check its column maximum.",lambda a:saddle(a),["3 4 1 2","1 3 4 2","5 5 5 5","0 1 1 0","-3 -5 -6 -8","7 4 8 2"],"One line of 4 integers representing a 2 by 2 matrix in row-major order.","Print the value or NONE.")


extend(add, BANK)
