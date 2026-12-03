; V04LEVEL  IN3、PC0 查询；VALUE 保留原码，≥80H 全亮，低于则全灭。

; 将需要在调试器中查看的变量设为公开符号。
PUBLIC VALUE

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX

    ; 初始化 8255：向控制口写入 99H，方式 0，A 和 C 口输入、B 口输出。
    MOV DX, 0646H
    MOV AL, 99H
    OUT DX, AL

SAMPLE:
    ; 写 ADC0809 的 I/O 端口，启动一次转换。
    MOV DX, 0600H
    XOR AL, AL
    OUT DX, AL

    MOV DX, 0644H

; 先确认 EOC 已变低，表明本次转换已开始。
WAIT_EOC_LOW:
    IN  AL, DX
    TEST AL, 01H
    JNZ WAIT_EOC_LOW

; 再等待 EOC 变高，确认转换完成后才读样值。
WAIT_EOC_HIGH:
    IN  AL, DX
    TEST AL, 01H
    JZ  WAIT_EOC_HIGH

    MOV DX, 0600H
    IN  AL, DX
    MOV VALUE, AL
    CMP AL, 80H
    JB BELOW_THRESHOLD
    MOV AL, 0FFH
    JMP WRITE_LED
BELOW_THRESHOLD:
    XOR AL, AL
WRITE_LED:
    MOV DX, 0642H
    OUT DX, AL

    JMP SAMPLE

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
