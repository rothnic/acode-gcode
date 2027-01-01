; Editor sample only. Includes invalid lines.

; Commands, addresses and numbers
%
O1200
N10 G90 (absolute mode)
N20 g1x-.5Y+2.Z0.25 F600
/1 N30 T2 M6
N40 G1 X 2. Y-.25*47
G28 X Y
%

; Variables, expressions and quoted text
#1 = 2.5
#<offset> = [#1 * 2]
G1 X[#<offset>]
M550 P"Print profile"
SET_PIN PIN=fan VALUE=1

; Macro B and print output
#149=FIX[ABS[#1]]
IF[ABS[#149]GEABS[#1]]GOTO80
G65P9526X0B#149S[#1]
DPRNT[VALUE*#149[44]]
N80 (label)

; Display messages and filenames
M0 Insert tool
M1 Optional stop
M23 PART.GCO
M28 JOB.GCO
M30 PART.GCO
M32 !JOB.GCO
M33 PART.GCO
/1 N50 M117 Pass 1 (preview)
M118 Layer 2
M928 TRACE.TXT

; These lines intentionally show warnings
G1 X1.2.3
G1 X-
G1 X0 (unclosed comment
G1 Y0 )
