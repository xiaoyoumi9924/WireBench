; C10TIMER  直接输入 4 位 MMSS 的秒级倒计时器（如 0015 即 15 秒；A 启停、B 暂停/继续、C 退出）。
; 接线提示：18.432 kHz 接 CLK0，OUT0 接 MIR7。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 81H，方式 0，A、B 口输出，C 口高四位输出、低四位输入。
    MOV DX, 0606H
    MOV AL, 81H
    OUT DX, AL
    CALL BLANK_DISPLAY
    CALL RESET_ALL

    ; 安装中断：关中断后保存旧向量和原 8259 掩码，再写入本程序的入口。
    CLI
    ; 设置 8254：通道 0 改为方式 0，此控制字本身不装入新初值。
    MOV DX, 0646H
    MOV AL, 30H
    OUT DX, AL
    XOR AX, AX
    MOV ES, AX
    IN  AL, 21H
    MOV OLD_MASK, AL
    MOV AX, ES:[3CH]
    MOV OLD_IRQ7_OFF, AX
    MOV AX, ES:[3CH+2]
    MOV OLD_IRQ7_SEG, AX
    MOV WORD PTR ES:[3CH], OFFSET HANDLE_IRQ7
    MOV WORD PTR ES:[3CH+2], CS
    MOV AL, OLD_MASK
    ; 以旧掩码为基准，放通 IRQ7，保留系统原有中断位。
    AND AL, 07FH
    OUT 21H, AL
    STI

; 大模块：主循环。持续刷新数码管，处理读到的按键或运行状态。
MAIN_LOOP:
    CALL BUILD_DISPLAY
    CALL REFRESH_DISPLAY
    CALL GET_KEY_EVENT
    JC  MAIN_LOOP
    CMP AL, 0CH
    JE  QUIT
    ; 退出清理：关中断后恢复原掩码与向量，避免影响下一次运行。
    CLI
    CALL HANDLE_KEY
    STI
    JMP MAIN_LOOP

; 退出路径：结束当前实验并返回运行环境。
QUIT:
    ; 退出清理：关中断后恢复原掩码与向量，避免影响下一次运行。
    CLI
    ; 设置 8254：通道 0 改为方式 0，此控制字本身不装入新初值。
    MOV DX, 0646H
    MOV AL, 30H
    OUT DX, AL
    MOV AL, OLD_MASK
    OUT 21H, AL
    XOR AX, AX
    MOV ES, AX
    MOV AX, OLD_IRQ7_OFF
    MOV ES:[3CH], AX
    MOV AX, OLD_IRQ7_SEG
    MOV ES:[3CH+2], AX
    STI
    CALL BLANK_DISPLAY
    MOV AX, 4C00H
    INT 21H

; 子程序：按键值区分数字和功能键，更新输入或当前运行状态。
HANDLE_KEY PROC NEAR
    CMP AL, 0AH
    JE  ON_A
    CMP AL, 0BH
    JNE CHK_DIG
    JMP ON_B
CHK_DIG:
    CMP AL, 9
    JA  HK_RET
    CMP BYTE PTR CS:T_STATE, 0
    JNE HK_RET

    MOV BL, IN_DIGITS[1]
    MOV IN_DIGITS[0], BL
    MOV BL, IN_DIGITS[2]
    MOV IN_DIGITS[1], BL
    MOV BL, IN_DIGITS[3]
    MOV IN_DIGITS[2], BL
    MOV IN_DIGITS[3], AL
HK_RET:
    RET

ON_A:
    CMP BYTE PTR CS:T_STATE, 0
    JNE DO_CANCEL

    MOV AL, IN_DIGITS[0]
    MOV CL, 10
    MUL CL
    ADD AL, IN_DIGITS[1]
    MOV CL, 60
    MUL CL
    MOV BX, AX
    MOV AL, IN_DIGITS[2]
    CMP AL, 5
    JA  HK_RET
    MOV CL, 10
    MUL CL
    ADD AL, IN_DIGITS[3]
    XOR AH, AH
    ADD AX, BX
    OR  AX, AX
    JZ  HK_RET
    MOV CS:SEC_LEFT, AX
    CALL PROGRAM_1HZ
    MOV BYTE PTR CS:T_STATE, 1
    RET
DO_CANCEL:
    CALL RESET_ALL
    RET

ON_B:
    CMP BYTE PTR CS:T_STATE, 1
    JNE CHK_RES
    MOV BYTE PTR CS:T_STATE, 2
    RET
CHK_RES:
    CMP BYTE PTR CS:T_STATE, 2
    JNE HK_RET
    CALL PROGRAM_1HZ
    MOV BYTE PTR CS:T_STATE, 1
    RET
HANDLE_KEY ENDP

    ; 子程序：将当前状态恢复到初值。
RESET_ALL PROC NEAR
    MOV BYTE PTR CS:T_STATE, 0
    MOV WORD PTR CS:SEC_LEFT, 0
    XOR AX, AX
    MOV WORD PTR IN_DIGITS[0], AX
    MOV WORD PTR IN_DIGITS[2], AX
    RET
RESET_ALL ENDP

; 大模块：IRQ7 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。
HANDLE_IRQ7:
    PUSH AX
    ; 若初始化时已有挂起的定时请求，只清除标志并结束这次中断。
    CMP BYTE PTR CS:SKIP_EDGE, 0
    JE  T_TICK
    MOV BYTE PTR CS:SKIP_EDGE, 0
    JMP T_EOI
T_TICK:
    CMP BYTE PTR CS:T_STATE, 1
    JNE T_EOI
    CMP WORD PTR CS:SEC_LEFT, 0
    JE  T_EOI
    DEC WORD PTR CS:SEC_LEFT
T_EOI:
    ; 给主 8259 发送 EOI（67H），结束 IRQ7。
    MOV AL, 67H
    OUT 20H, AL
    POP AX
    IRET

T_STATE   DB 0
SEC_LEFT  DW 0
SKIP_EDGE DB 0

; 子程序：配置 8254 周期计数，OUT0 到时送出中断触发信号。
PROGRAM_1HZ PROC NEAR
    ; 设置 8254：通道 0 设为方式 2，初值按低、高字节顺序写入。
    MOV DX, 0646H
    MOV AL, 34H
    OUT DX, AL
    MOV DX, 0640H
    MOV AX, 18432
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL
    ; 读 8259 的请求寄存器，记录定时器初始化后已经挂起的请求。
    MOV AL, 0AH
    OUT 20H, AL
    IN  AL, 20H
    AND AL, 80H
    MOV CS:SKIP_EDGE, AL
    RET
PROGRAM_1HZ ENDP

; 子程序：将当前数值或状态转换为数码管可显示的段码。
BUILD_DISPLAY PROC NEAR
    XOR AX, AX
    MOV WORD PTR DISPLAY_BUF[0], AX
    MOV WORD PTR DISPLAY_BUF[2], AX
    MOV WORD PTR DISPLAY_BUF[4], AX
    PUSHF
    CLI
    MOV AL, CS:T_STATE
    MOV BX, CS:SEC_LEFT
    POPF
    CMP AL, 0
    JE  SHOW_EDIT

    MOV AX, BX
    XOR DX, DX
    MOV CX, 60
    DIV CX
    MOV DI, OFFSET DISPLAY_BUF
    CALL PUT_TWO
    OR  BYTE PTR DISPLAY_BUF[1], 80H
    MOV AX, DX
    ADD DI, 2
    CALL PUT_TWO
    RET

SHOW_EDIT:
    XOR SI, SI
SE_LOOP:
    XOR BX, BX
    MOV BL, IN_DIGITS[SI]
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[SI], AL
    INC SI
    CMP SI, 4
    JB  SE_LOOP
    OR  BYTE PTR DISPLAY_BUF[1], 80H
    RET
BUILD_DISPLAY ENDP

; 子程序：把一个两位十进制数拆成十位和个位，写入显示缓冲。
PUT_TWO PROC NEAR
    MOV CL, 10
    DIV CL
    XOR BX, BX
    MOV BL, AL
    MOV AL, SEG_CODES[BX]
    MOV [DI], AL
    MOV BL, AH
    MOV AL, SEG_CODES[BX]
    MOV [DI+1], AL
    RET
PUT_TWO ENDP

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

    ; 子程序：消耗指定的循环次数，等待信号稳定或保持输出。
HOLD_DIGIT PROC NEAR
    PUSH CX
    MOV CX, 2400

; 延时保持当前位亮起，也给按键扫描留出稳定时间。
DISPLAY_DELAY:
    LOOP DISPLAY_DELAY
    POP CX
    RET
HOLD_DIGIT ENDP

; 子程序：检测按键是否稳定，确认一次新按下才交给主程序。
GET_KEY_EVENT PROC NEAR
    CALL SCAN_KEYS
    CMP AL, KEY_CANDIDATE
    JE  SAME_SAMPLE
    MOV KEY_CANDIDATE, AL
    MOV KEY_STREAK, 1
    JMP NO_KEY_EVENT

; 原始按键值保持一致时继续确认，避免将抖动当成新键。
SAME_SAMPLE:
    CMP KEY_STREAK, 3
    JAE NO_KEY_EVENT
    INC KEY_STREAK
    CMP KEY_STREAK, 3
    JB  NO_KEY_EVENT
    CMP AL, 0FFH
    JNE CHECK_PRESS
    MOV KEY_HELD, 0
    JMP NO_KEY_EVENT

; 判断稳定键值是否属于一次新按下。
CHECK_PRESS:
    CMP AL, 0FEH
    JE  NO_KEY_EVENT
    CMP KEY_HELD, 0
    JNE NO_KEY_EVENT
    MOV KEY_HELD, 1
    CLC
    RET
NO_KEY_EVENT:
    STC
    RET
GET_KEY_EVENT ENDP

; 子程序：逐列输出扫描码、读取行输入，仅把有效单键换成键值。
SCAN_KEYS PROC NEAR
    CALL BLANK_DISPLAY
    XOR SI, SI
    MOV DI, 0FFH

; 逐列选通键盘并采样行线，换到下一列前保存结果。
SCAN_COLUMN:
    MOV AL, DIGIT_MASKS[SI]
    MOV DX, 0600H
    OUT DX, AL
    MOV CX, 20
SETTLE_COLUMN:
    LOOP SETTLE_COLUMN
    MOV DX, 0604H
    IN  AL, DX
    NOT AL
    AND AL, 0FH
    JZ  NEXT_COLUMN
    XOR BX, BX
    MOV BL, AL
    MOV AL, ROW_BASE[BX]
    CMP AL, 0FEH
    JE  MULTIPLE_KEYS
    CMP DI, 0FFH
    JNE MULTIPLE_KEYS
    XOR AH, AH
    ADD AX, SI
    MOV DI, AX
NEXT_COLUMN:
    INC SI
    CMP SI, 4
    JB  SCAN_COLUMN
    JMP KEYS_SCANNED

; 多键同时按下时不给出单键事件。
MULTIPLE_KEYS:
    MOV DI, 0FEH
KEYS_SCANNED:
    CALL BLANK_DISPLAY
    MOV AX, DI
    RET
SCAN_KEYS ENDP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK      DB 0
OLD_IRQ7_OFF  DW 0
OLD_IRQ7_SEG  DW 0
DIGIT_MASKS   DB 0FEH, 0FDH, 0FBH, 0F7H, 0EFH, 0DFH
SEG_CODES     DB 3FH, 06H, 5BH, 4FH, 66H, 6DH, 7DH, 07H
              DB 7FH, 6FH, 77H, 7CH, 39H, 5EH, 79H, 71H
ROW_BASE      DB 0FFH, 0, 4, 0FEH, 8, 0FEH, 0FEH, 0FEH
              DB 12, 0FEH, 0FEH, 0FEH, 0FEH, 0FEH, 0FEH, 0FEH
KEY_CANDIDATE DB 0FFH
KEY_STREAK    DB 0
KEY_HELD      DB 0
DISPLAY_BUF   DB 6 DUP(0)
IN_DIGITS     DB 0, 0, 0, 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
