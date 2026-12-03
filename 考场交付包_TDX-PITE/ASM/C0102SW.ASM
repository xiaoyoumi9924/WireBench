; C0102SW  8255 开关状态变化记录 16 次存入外部 SRAM 8000:0000..000F，同步 LED 显示。

CODE SEGMENT
ASSUME CS:CODE

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    ; 初始化 8255：向控制口写入 90H，方式 0，A 口输入、B 和 C 口输出。
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL

    ; 外扩 SRAM 的段地址是 8000H，用 ES 配合偏移访问。
    MOV AX, 8000H
    MOV ES, AX
    XOR SI, SI
    MOV CX, 16

    MOV DX, 0640H
    IN  AL, DX
    MOV BL, AL
    MOV DX, 0642H
    OUT DX, AL

WAIT_CHANGE:
    MOV DX, 0640H
    IN  AL, DX
    ; 输出到 B 口：换成 LED 端口地址，AL 中仍是刚读到的开关数据。
    MOV DX, 0642H
    OUT DX, AL
    CMP AL, BL
    JE  WAIT_CHANGE

    MOV BH, AL
    PUSH CX
    MOV CX, 8000
DB_WAIT:
    LOOP DB_WAIT
    POP CX
    MOV DX, 0640H
    IN  AL, DX
    CMP AL, BH
    JNE WAIT_CHANGE

    MOV BL, AL
    MOV ES:[SI], AL
    INC SI
    LOOP WAIT_CHANGE

    MOV AX, 4C00H
    INT 21H

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
