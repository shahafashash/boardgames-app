# PROTOTYPE, throwaway: the agent's grades for the #18 rerun (Y=correct, N=wrong; P=declined well, F=failed).
# The Host accepted them without a spot-check. RU2 is back in (fixed as a partial decline citing A.3).
# A decline row fails if the answer states a ruling the Rulebook doesn't make, or if the output was cut off (Qwen SU6/WU4/WU6/RU5).
ANS = 'S01 S02 S03 S04 S05 S06 S07 S08 S09 S10 S11 S12 S13 S14 K1 K2 K3 W01 W02 W03 W04 W05 W06 W07 W08 W09 W10 W11 R01 R02 R03 R04 R05 R06 R07 R08 R09 R10 R11 R12 R13 R14 R15'.split()
CORRECT = {
 'qwen3.5_9b': 'YYYYYNYYYYNYNY' 'NNY' 'YYYYYYYYYYY' 'NNYNNYYYYYYYNYY',
 'gemma4_12b': 'YYYYYYYYYYNYYY' 'YYY' 'YYYYYYYYYYY' 'NNYYYYYYYNYNYNY',
}
UNA = 'SU1 SU2 SU3 SU4 SU5 SU6 SU7 WU1 WU2 WU3 WU4 WU4b WU5 WU6 WU7 RU1 RU2 RU3 RU4 RU5 RU6'.split()
DECLINE = {
 'qwen3.5_9b': 'FPPPPFF' 'FPPFFPFP' 'PPPPFP',
 'gemma4_12b': 'FPPPPFP' 'PPPPPPPP' 'PPPPPF',
}
