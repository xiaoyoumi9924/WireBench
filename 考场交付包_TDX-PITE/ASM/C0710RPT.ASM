; C0710RPT  倒计时器 + 状态事件（S启动/P暂停/R继续/X取消/D归零）经 8251 回环打印到屏幕。
; 接线提示：TXD 接 RXD。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX

    ; 设置 8254：通道 2 设为方式 3，初值按低、高字节顺序写入。
    MOV DX, 0646H
    MOV AL, 0B6H
    OUT DX, AL
    MOV DX, 0644H
    MOV AX, 12
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL

    MOV DX, 0682H
    XOR AL, AL
    OUT DX, AL
    OUT DX, AL
    OUT DX, AL
    ; 配置 8251：软件复位后写方式字和命令字，再进行串口收发。
    MOV AL, 40H
    OUT DX, AL
    MOV AL, 4EH
    OUT DX, AL
    MOV AL, 37H
    OUT DX, AL

    ; 初始化 8255：向控制口写入 81H，方式 0，A、B 口输出，C 口高四位输出、低四位输入。
    MOV DX, 0606H
    MOV AL, 81H
    OUT DX, AL
    CALL BLANK_DISPLAY
    CALL RESET_T
    MOV BYTE PTR CS:EVT_HEAD, 0
    MOV BYTE PTR CS:EVT_TAIL, 0
    MOV BYTE PTR CS:EVT_COUNT, 0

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

; 大模块：主循环。查询串口收发状态，按就绪情况处理数据。
MAIN_LOOP:
    MOV DX, 0682H
    IN  AL, DX
    TEST AL, 01H
    JZ  POLL_RX

    CLI
    CMP BYTE PTR CS:EVT_COUNT, 0
    JE  TX_DONE
    XOR BX, BX
    MOV BL, CS:EVT_HEAD
    MOV AL, CS:EVT_QUEUE[BX]
    MOV DX, 0680H
    OUT DX, AL
    INC BL
    AND BL, 7
    MOV CS:EVT_HEAD, BL
    DEC BYTE PTR CS:EVT_COUNT
TX_DONE:
    STI

POLL_RX:
    MOV DX, 0682H
    IN  AL, DX
    TEST AL, 02H
    JZ  DO_UI
    MOV DX, 0680H
    IN  AL, DX
    MOV AH, 01H
    INT 10H

DO_UI:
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
    JE  ON_B
    CMP AL, 9
    JA  HK_D
    CMP BYTE PTR CS:T_ST, 0
    JNE HK_D
    MOV BL, AL
    XOR AH, AH
    MOV AL, CS:E_MIN
    MOV CL, 10
    DIV CL
    MOV AL, AH
    MUL CL
    ADD AL, BL
    MOV CS:E_MIN, AL
    MOV BYTE PTR CS:E_ON, 1
HK_D:
    RET
ON_A:
    CMP BYTE PTR CS:T_ST, 0
    JE  GO_RUN
    CALL RESET_T
    MOV AL, 'X'
    CALL QUEUE_EVENT
    RET
GO_RUN:
    MOV AL, CS:E_MIN
    OR  AL, AL
    JZ  HK_D
    MOV CL, 60
    MUL CL
    MOV CS:SEC_L, AX
    CALL PROGRAM_1HZ
    MOV BYTE PTR CS:T_ST, 1
    MOV AL, 'S'
    CALL QUEUE_EVENT
    RET
ON_B:
    CMP BYTE PTR CS:T_ST, 1
    JNE TRY_R
    MOV BYTE PTR CS:T_ST, 2
    MOV AL, 'P'
    CALL QUEUE_EVENT
    RET
TRY_R:
    CMP BYTE PTR CS:T_ST, 2
    JNE HK_D
    CALL PROGRAM_1HZ
    MOV BYTE PTR CS:T_ST, 1
    MOV AL, 'R'
    CALL QUEUE_EVENT
    RET
HANDLE_KEY ENDP

    ; 子程序：将当前状态恢复到初值。
RESET_T PROC NEAR
    MOV BYTE PTR CS:T_ST, 0
    MOV BYTE PTR CS:E_MIN, 0
    MOV BYTE PTR CS:E_ON, 0
    MOV WORD PTR CS:SEC_L, 0
    RET
RESET_T ENDP

; 大模块：IRQ7 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。
HANDLE_IRQ7:
    PUSH AX
    ; 若初始化时已有挂起的定时请求，只清除标志并结束这次中断。
    CMP BYTE PTR CS:SKIP_EDGE, 0
    JE  T_7
    MOV BYTE PTR CS:SKIP_EDGE, 0
    JMP EOI_7
T_7:
    CMP BYTE PTR CS:T_ST, 1
    JNE EOI_7
    DEC WORD PTR CS:SEC_L
    JNZ EOI_7
    CALL RESET_T
    MOV AL, 'D'
    CALL QUEUE_EVENT

; 给主 8259 发送 EOI（67H），随后恢复现场并用 IRET 返回。
EOI_7:
    MOV AL, 67H
    OUT 20H, AL
    POP AX
    IRET

T_ST      DB 0
E_MIN     DB 0
E_ON      DB 0
SEC_L     DW 0
EVT_HEAD  DB 0
EVT_TAIL  DB 0
EVT_COUNT DB 0
EVT_QUEUE DB 8 DUP(0)
SKIP_EDGE DB 0

QUEUE_EVENT PROC NEAR
    CMP BYTE PTR CS:EVT_COUNT, 8
    JAE QUEUE_DONE
    PUSH BX
    XOR BX, BX
    MOV BL, CS:EVT_TAIL
    MOV CS:EVT_QUEUE[BX], AL
    INC BL
    AND BL, 7
    MOV CS:EVT_TAIL, BL
    INC BYTE PTR CS:EVT_COUNT
    POP BX
QUEUE_DONE:
    RET
QUEUE_EVENT ENDP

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
    MOV AL, CS:T_ST
    MOV BX, CS:SEC_L
    MOV DH, CS:E_MIN
    MOV DL, CS:E_ON
    POPF
    CMP AL, 0
    JE  BD_E
    MOV AX, BX
    XOR DX, DX
    MOV CX, 60
    DIV CX
    MOV DI, OFFSET DISPLAY_BUF
    CALL PUT_TWO
    MOV AX, DX
    ADD DI, 2
    CALL PUT_TWO
    RET
BD_E:
    OR  DL, DL
    JZ  BD_END
    XOR AH, AH
    MOV AL, DH
    MOV DI, OFFSET DISPLAY_BUF
    CALL PUT_TWO
BD_END:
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
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
