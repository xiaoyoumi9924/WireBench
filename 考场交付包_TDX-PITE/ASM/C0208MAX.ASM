; C0208MAX  扫描外扩 SRAM 16 字节求无符号最大值与最小值，存入 0010H/0011H 并在数码管分侧显示。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。填充 SRAM 样本、遍历求极值并生成数码管段码。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 81H，方式 0，A、B 口输出，C 口高四位输出、低四位输入。
    MOV DX, 0606H
    MOV AL, 81H
    OUT DX, AL
    CALL BLANK_DISPLAY

    ; 外扩 SRAM 的段地址是 8000H，写入 16 个测试样本。
    MOV AX, 8000H
    MOV ES, AX
    XOR SI, SI
    MOV CX, 16
FILL_SRAM:
    MOV AL, SAMPLE_DATA[SI]
    MOV ES:[SI], AL
    INC SI
    LOOP FILL_SRAM

    ; 遍历 8000:0000..000F，BH 存最大值，BL 存最小值。
    MOV AL, ES:[0]
    MOV BH, AL
    MOV BL, AL
    MOV SI, 1
    MOV CX, 15
SCAN_LOOP:
    MOV AL, ES:[SI]
    CMP AL, BH
    JBE CHK_MIN
    MOV BH, AL
CHK_MIN:
    CMP AL, BL
    JAE NEXT_ITEM
    MOV BL, AL
NEXT_ITEM:
    INC SI
    LOOP SCAN_LOOP

    MOV ES:[10H], BH
    MOV ES:[11H], BL

    ; 将最大值填入左侧两位，最小值填入右侧两位。
    MOV AL, BH
    CALL PUT_HEX_LEFT
    MOV BYTE PTR DISPLAY_BUF[2], 00H
    MOV BYTE PTR DISPLAY_BUF[3], 00H
    MOV AL, BL
    CALL PUT_HEX_RIGHT

; 大模块：主循环。持续动态刷新六位数码管。
MAIN_LOOP:
    CALL REFRESH_DISPLAY
    JMP MAIN_LOOP

; 子程序：把 AL 转为两位十六进制填入 DISPLAY_BUF[0..1]。
PUT_HEX_LEFT PROC NEAR
    MOV AH, AL
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    XOR BX, BX
    MOV BL, AL
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[0], AL
    MOV BL, AH
    AND BL, 0FH
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[1], AL
    RET
PUT_HEX_LEFT ENDP

; 子程序：把 AL 转为两位十六进制填入 DISPLAY_BUF[4..5]。
PUT_HEX_RIGHT PROC NEAR
    MOV AH, AL
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    XOR BX, BX
    MOV BL, AL
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[4], AL
    MOV BL, AH
    AND BL, 0FH
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[5], AL
    RET
PUT_HEX_RIGHT ENDP

; 子程序：依次刷新各位数码管，让缓冲区内容连续显示。
REFRESH_DISPLAY PROC NEAR
    XOR SI, SI
REFRESH_NEXT:
    MOV AL, DISPLAY_BUF[SI]
    MOV AH, DIGIT_MASKS[SI]
    CALL SHOW_DIGIT
    CALL HOLD_DIGIT
    INC SI
    CMP SI, 6
    JB  REFRESH_NEXT
    CALL BLANK_DISPLAY
    RET
REFRESH_DISPLAY ENDP

; 子程序：换位前先关显示，再送段码和位选，避免换位时串亮。
SHOW_DIGIT PROC NEAR
    MOV DX, 0602H
    XCHG AL, AH
    PUSH AX
    XOR AL, AL
    OUT DX, AL
    POP AX
    MOV DX, 0600H
    OUT DX, AL
    MOV DX, 0602H
    MOV AL, AH
    OUT DX, AL
    RET
SHOW_DIGIT ENDP

; 子程序：关闭所有位选，使数码管熄屏。
BLANK_DISPLAY PROC NEAR
    MOV AX, 0FF00H
    CALL SHOW_DIGIT
    RET
BLANK_DISPLAY ENDP

; 子程序：消耗指定的循环次数，保持当前位稳定亮起。
HOLD_DIGIT PROC NEAR
    PUSH CX
    MOV CX, 2400
DISPLAY_DELAY:
    LOOP DISPLAY_DELAY
    POP CX
    RET
HOLD_DIGIT ENDP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
SAMPLE_DATA   DB 3AH, 12H, 0E7H, 45H, 08H, 9BH, 0C4H, 21H
              DB 7FH, 0F2H, 19H, 63H, 05H, 88H, 0D1H, 40H
DIGIT_MASKS   DB 0FEH, 0FDH, 0FBH, 0F7H, 0EFH, 0DFH
SEG_CODES     DB 3FH, 06H, 5BH, 4FH, 66H, 6DH, 7DH, 07H
              DB 7FH, 6FH, 77H, 7CH, 39H, 5EH, 79H, 71H
DISPLAY_BUF   DB 6 DUP(0)
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
