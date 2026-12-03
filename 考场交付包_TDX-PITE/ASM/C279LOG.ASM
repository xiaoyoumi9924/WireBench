; C279LOG  三模块 02+07+09：键盘按键经 8251 回环收发，显示在数码管并顺序存入 SRAM。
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

    MOV DX, 0602H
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
    MOV DX, 0686H
    MOV AL, 81H
    OUT DX, AL
    CALL BLANK_DISPLAY
    MOV REC_IDX, 0

; 大模块：主循环。持续刷新数码管，处理读到的按键或运行状态。
MAIN_LOOP:
    CALL REFRESH_DISPLAY
    CALL GET_KEY_EVENT
    JC  POLL_TX
    CMP AL, 0FH
    JE  QUIT
    MOV TX_DATA, AL
    MOV TX_PEND, 1

POLL_TX:
    CMP TX_PEND, 0
    JE  POLL_RX
    MOV DX, 0602H
    IN  AL, DX
    TEST AL, 01H
    JZ  POLL_RX
    MOV AL, TX_DATA
    MOV DX, 0600H
    OUT DX, AL
    MOV TX_PEND, 0

POLL_RX:
    MOV DX, 0602H
    IN  AL, DX
    TEST AL, 02H
    JZ  MAIN_LOOP
    MOV DX, 0600H
    IN  AL, DX
    AND AL, 0FH

    MOV SI, REC_IDX
    CMP SI, 16
    JAE UPD_DISP
    MOV BX, 8000H
    MOV ES, BX
    MOV ES:[SI], AL
    INC REC_IDX

UPD_DISP:
    XOR BX, BX
    MOV BL, AL
    MOV AX, WORD PTR DISPLAY_BUF[1]
    MOV WORD PTR DISPLAY_BUF[0], AX
    MOV AX, WORD PTR DISPLAY_BUF[3]
    MOV WORD PTR DISPLAY_BUF[2], AX
    MOV AL, DISPLAY_BUF[5]
    MOV DISPLAY_BUF[4], AL
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[5], AL
    JMP MAIN_LOOP

; 退出路径：结束当前实验并返回运行环境。
QUIT:
    CALL BLANK_DISPLAY
    MOV AX, 4C00H
    INT 21H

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
    MOV DX, 0682H
    XCHG AL, AH
    PUSH AX
    XOR AL, AL
    OUT DX, AL
    POP AX
    MOV DX, 0680H
    OUT DX, AL
    MOV DX, 0682H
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
    MOV DX, 0680H
    OUT DX, AL
    MOV CX, 20
SETTLE_COLUMN:
    LOOP SETTLE_COLUMN
    MOV DX, 0684H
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
DIGIT_MASKS   DB 0FEH, 0FDH, 0FBH, 0F7H, 0EFH, 0DFH
SEG_CODES     DB 3FH, 06H, 5BH, 4FH, 66H, 6DH, 7DH, 07H
              DB 7FH, 6FH, 77H, 7CH, 39H, 5EH, 79H, 71H
ROW_BASE      DB 0FFH, 0, 4, 0FEH, 8, 0FEH, 0FEH, 0FEH
              DB 12, 0FEH, 0FEH, 0FEH, 0FEH, 0FEH, 0FEH, 0FEH
KEY_CANDIDATE DB 0FFH
KEY_STREAK    DB 0
KEY_HELD      DB 0
DISPLAY_BUF   DB 6 DUP(0)
TX_PEND       DB 0
TX_DATA       DB 0
REC_IDX       DW 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
