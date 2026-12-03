; C0208SEG  从外部 SRAM 8000:0000..0005 读取 6 个数字实时显示在六位数码管（启动预填 345678）。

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

    ; 外扩 SRAM 的段地址是 8000H，用 ES 配合偏移访问。
    MOV AX, 8000H
    MOV ES, AX
    XOR SI, SI
COPY_INIT:
    MOV AL, INIT_DIGITS[SI]
    MOV ES:[SI], AL
    INC SI
    CMP SI, 6
    JB  COPY_INIT

; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。
MAIN_LOOP:
    XOR SI, SI
SCAN_SIX:
    MOV AL, ES:[SI]
    AND AL, 0FH
    XOR BX, BX
    MOV BL, AL
    MOV AL, SEG_CODES[BX]
    MOV AH, DIGIT_MASKS[SI]
    CALL SHOW_DIGIT
    CALL HOLD_DIGIT
    INC SI
    CMP SI, 6
    JB  SCAN_SIX
    CALL BLANK_DISPLAY
    JMP MAIN_LOOP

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

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
DIGIT_MASKS DB 0FEH, 0FDH, 0FBH, 0F7H, 0EFH, 0DFH
SEG_CODES   DB 3FH, 06H, 5BH, 4FH, 66H, 6DH, 7DH, 07H
            DB 7FH, 6FH, 77H, 7CH, 39H, 5EH, 79H, 71H
INIT_DIGITS DB 3, 4, 5, 6, 7, 8
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
