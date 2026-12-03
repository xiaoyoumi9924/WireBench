; B24_ADC_EOC_POLL  ADC0809 查询 EOC 结束标志采样（带超时防死锁）。

CODE SEGMENT
ASSUME CS:CODE

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    ; 初始化 8255：向控制口写入 81H，方式 0，A、B 口输出，C 口高四位输出、低四位输入。
    MOV DX, 0646H
    MOV AL, 81H
    OUT DX, AL

; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。
MAIN_LP:
    MOV DX, 0600H
    OUT DX, AL

    MOV CX, 1000H
WAIT_LO:
    MOV DX, 0644H
    IN  AL, DX
    TEST AL, 01H
    JZ  WAIT_HI_INIT
    LOOP WAIT_LO
    JMP SAMPLE_TIMEOUT
WAIT_HI_INIT:
    MOV CX, 2000H
WAIT_HI:
    MOV DX, 0644H
    IN  AL, DX
    TEST AL, 01H
    JNZ READ_RES
    LOOP WAIT_HI
SAMPLE_TIMEOUT:
    MOV AL, 80H
    JMP OUT_LED
READ_RES:
    MOV DX, 0600H
    IN  AL, DX
OUT_LED:
    MOV DX, 0642H
    OUT DX, AL
    JMP MAIN_LP

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START