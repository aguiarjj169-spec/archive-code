"""Teste numérico da curva de saída e de uma inversão aos 80 ms."""
from math import isclose


def value(origin, target, elapsed, duration, reduced=False):
    if reduced or duration<=0 or elapsed>=duration:
        return target
    t=max(0,elapsed/duration)
    return target+(origin-target)*(1-t)**3


def demo(fps):
    mid=value(0,1,80,160)
    assert mid==0.875
    assert value(mid,0,0,160)==mid
    assert value(mid,0,0,160,True)==0
    samples=[]
    # Inclua os instantes de entrada mesmo quando caem entre dois quadros.
    times=sorted(set([0,80,240]+[n*1000/fps for n in range(int(.24*fps)+2)]))
    for time in times:
        current=value(0,1,time,160) if time<80 else value(mid,0,time-80,160)
        assert 0<=current<=1
        if time>80:
            assert current<=samples[-1]
        samples.append(current)
    assert isclose(max(samples),mid) and samples[-1]==0
    print(f"{fps} fps | 80 ms = {mid:.3f} | 240 ms = {samples[-1]:.3f}")


if __name__=="__main__":
    for fps in (30,60,144):
        demo(fps)
