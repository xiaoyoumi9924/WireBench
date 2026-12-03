; C0204ADC  ADC0809 连续采样 16 点存入外部 SRAM 8000:0000..000F，平均值存 VALUE 与 0010H。
; 接线提示：ADJ 接 IN0。

; 将需要在调试器中查看的变量设为公开符号。
PUBLIC VALUE

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 外扩 SRAM 的段地址是 8000H，用 ES 配合偏移访问。
    MOV AX, 8000H
    MOV ES, AX

    XOR SI, SI
    XOR BX, BX
    MOV CX, 16

SAMPLE_NEXT:
    ; 写 ADC0809 的 I/O 端口，启动一次转换。
    MOV DX, 0600H
    XOR AL, AL
    OUT DX, AL
    PUSH CX
    MOV CX, 2000
WAIT_ADC:
    LOOP WAIT_ADC
    POP CX
    IN  AL, DX
    MOV ES:[SI], AL
    INC SI
    XOR AH, AH
    ADD BX, AX
    LOOP SAMPLE_NEXT

    MOV AX, BX
    SHR AX, 1
    SHR AX, 1
    SHR AX, 1
    SHR AX, 1
    MOV VALUE, AL
    MOV ES:[SI], AL

    MOV AX, 4C00H
    INT 21H

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
VALUE DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
