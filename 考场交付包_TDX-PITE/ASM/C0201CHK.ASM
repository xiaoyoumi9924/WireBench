; C0201CHK  将 00H..1FH 按奇偶分拣到 SRAM 两段区域，用 K0 切换在 LED 上查看统计结果。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。完成 32 字节奇偶分拣到 SRAM，并配置 8255。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 90H，方式 0，A 口输入、B 和 C 口输出。
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL

    ; 外扩 SRAM 的段地址是 8000H，SI 指向偶区 0000H，DI 指向奇区 0020H。
    MOV AX, 8000H
    MOV ES, AX
    XOR SI, SI
    MOV DI, 0020H
    XOR AL, AL
    MOV CX, 32
SPLIT_LOOP:
    TEST AL, 01H
    JNZ PUT_ODD
    MOV ES:[SI], AL
    INC SI
    JMP NEXT_NUM
PUT_ODD:
    MOV ES:[DI], AL
    INC DI
NEXT_NUM:
    INC AL
    LOOP SPLIT_LOOP

    MOV AX, SI
    MOV EVEN_CNT, AL
    DEC DI
    MOV AL, ES:[DI]
    MOV LAST_ODD, AL

; 大模块：主循环。按 K0 状态在 LED 上显示偶数组长度或奇数组末值。
MAIN_LOOP:
    MOV DX, 0640H
    IN  AL, DX
    TEST AL, 01H
    JNZ SHOW_ODD_VAL
    MOV AL, EVEN_CNT
    JMP OUT_LED
SHOW_ODD_VAL:
    MOV AL, LAST_ODD
OUT_LED:
    MOV DX, 0642H
    OUT DX, AL
    JMP MAIN_LOOP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
EVEN_CNT DB 0
LAST_ODD DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
